"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import clsx from "clsx";
import { getArticleBySlug } from "@/lib/content";
import ReadingProgress from "./ui/ReadingProgress";

interface ArticleBodyProps {
  content: string;
  readTime: string;
}

type ReaderFontSize = "sm" | "base" | "lg";
type PlaybackRate = 1 | 1.25 | 1.5;
type SpeechStatus = "idle" | "playing" | "paused";
type VerdictOptionId =
  | "instant-classic"
  | "engineering-marvel"
  | "best-in-class"
  | "overhyped";

interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

interface ParsedTable {
  headers: string[];
  alignments: Array<"left" | "center" | "right">;
  rows: string[][];
}

interface ArticleFigure {
  src: string;
  caption: string;
  courtesy: string;
}

interface VerdictOption {
  id: VerdictOptionId;
  emoji: string;
  label: string;
  accentBar: string;
}

const FONT_SIZE_STORAGE_KEY = "autovaly_reader_font_size";
const SAVED_ARTICLES_KEY = "autovaly_saved_articles";
const SAVED_ARTICLES_EVENT = "autovaly-saved-articles-changed";
const POLL_STORAGE_KEY = "autovaly_article_polls_v1";

const PLAYBACK_RATES: readonly PlaybackRate[] = [1, 1.25, 1.5];

const FONT_SIZE_OPTIONS: ReadonlyArray<{
  value: ReaderFontSize;
  buttonLabel: string;
  ariaLabel: string;
}> = [
  { value: "sm", buttonLabel: "A-", ariaLabel: "Small article text size" },
  { value: "base", buttonLabel: "A", ariaLabel: "Default article text size" },
  { value: "lg", buttonLabel: "A+", ariaLabel: "Large article text size" },
];

const VERDICT_OPTIONS: readonly VerdictOption[] = [
  {
    id: "instant-classic",
    emoji: "🔥",
    label: "Instant Classic",
    accentBar: "from-accent to-orange-500",
  },
  {
    id: "engineering-marvel",
    emoji: "⚡",
    label: "Engineering Marvel",
    accentBar: "from-accent-cyan to-blue-500",
  },
  {
    id: "best-in-class",
    emoji: "💰",
    label: "Best in Class",
    accentBar: "from-accent-gold to-amber-500",
  },
  {
    id: "overhyped",
    emoji: "🤔",
    label: "Overhyped",
    accentBar: "from-slate-400 to-slate-500",
  },
];

const FONT_SCALE_STYLES: Record<
  ReaderFontSize,
  {
    prose: string;
    paragraph: string;
    list: string;
    blockquote: string;
    h2: string;
    h3: string;
    table: string;
  }
> = {
  sm: {
    prose: "prose prose-sm",
    paragraph: "text-sm sm:text-[15px] leading-relaxed",
    list: "text-sm sm:text-[15px]",
    blockquote: "text-base sm:text-lg",
    h2: "text-xl sm:text-2xl",
    h3: "text-lg sm:text-xl",
    table: "text-xs",
  },
  base: {
    prose: "prose prose-base",
    paragraph: "text-base sm:text-lg leading-relaxed",
    list: "text-base sm:text-lg",
    blockquote: "text-lg sm:text-xl",
    h2: "text-2xl sm:text-3xl",
    h3: "text-xl sm:text-2xl",
    table: "text-xs sm:text-sm",
  },
  lg: {
    prose: "prose prose-lg",
    paragraph: "text-lg sm:text-xl leading-loose",
    list: "text-lg sm:text-xl",
    blockquote: "text-xl sm:text-2xl",
    h2: "text-3xl sm:text-[34px]",
    h3: "text-2xl sm:text-[26px]",
    table: "text-sm sm:text-base",
  },
};

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function getSeededVerdictCounts(seedKey: string): Record<VerdictOptionId, number> {
  const h1 = hashString(`${seedKey}:instant-classic`);
  const h2 = hashString(`${seedKey}:engineering-marvel`);
  const h3 = hashString(`${seedKey}:best-in-class`);
  const h4 = hashString(`${seedKey}:overhyped`);

  return {
    "instant-classic": 42 + (h1 % 78),
    "engineering-marvel": 38 + (h2 % 84),
    "best-in-class": 26 + (h3 % 64),
    overhyped: 9 + (h4 % 29),
  };
}

function isVerdictOptionId(value: unknown): value is VerdictOptionId {
  return (
    value === "instant-classic" ||
    value === "engineering-marvel" ||
    value === "best-in-class" ||
    value === "overhyped"
  );
}

function isReaderFontSize(value: unknown): value is ReaderFontSize {
  return value === "sm" || value === "base" || value === "lg";
}

function readSavedArticleIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SAVED_ARTICLES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((id): id is string => typeof id === "string");
    }
  } catch {
    // Ignore storage read or JSON parse errors
  }
  return [];
}

function readPollVotes(): Record<string, VerdictOptionId> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(POLL_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const result: Record<string, VerdictOptionId> = {};
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        if (isVerdictOptionId(v)) {
          result[k] = v;
        }
      }
      return result;
    }
  } catch {
    // Ignore storage read or JSON parse errors
  }
  return {};
}

function splitTableRow(line: string): string[] {
  const stripped = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return stripped.split("|").map((cell) => cell.trim());
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.startsWith("|") || !trimmed.includes("|")) return false;
  const cells = splitTableRow(trimmed);
  if (cells.length === 0) return false;
  return cells.every((cell) => /^:?-{2,}:?$/.test(cell));
}

function parseMarkdownTable(block: string): ParsedTable | null {
  const lines = block
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) return null;
  if (!lines.every((line) => line.startsWith("|") && line.includes("|"))) {
    return null;
  }
  if (!isTableSeparatorLine(lines[1])) return null;

  const headers = splitTableRow(lines[0]);
  const separatorCells = splitTableRow(lines[1]);
  if (headers.length === 0 || separatorCells.length === 0) return null;

  const alignments: Array<"left" | "center" | "right"> = headers.map((_, idx) => {
    const sep = separatorCells[idx] ?? "";
    const startsColon = sep.startsWith(":");
    const endsColon = sep.endsWith(":");
    if (startsColon && endsColon) return "center";
    if (endsColon) return "right";
    return "left";
  });

  const rows = lines.slice(2).map((line) => {
    const cells = splitTableRow(line);
    if (cells.length < headers.length) {
      return [...cells, ...Array<string>(headers.length - cells.length).fill("")];
    }
    return cells.slice(0, headers.length);
  });

  return { headers, alignments, rows };
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*([^*\s][^*]*?)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function extractReadableSections(paragraphs: string[]): string[] {
  const sections: string[] = [];

  for (const raw of paragraphs) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    // Skip image markdown blocks
    if (/^!\[(.*?)\]\((.*?)\)$/.test(trimmed)) continue;

    // Convert pipe-tables into clean spoken sentences
    const table = parseMarkdownTable(trimmed);
    if (table) {
      const cleanHeaders = table.headers.map(stripInlineMarkdown);
      const spokenRows = table.rows
        .map((row) => {
          const cleanCells = row.map(stripInlineMarkdown);
          if (cleanCells.length === 0) return "";
          const lead = cleanCells[0];
          const details = cleanCells
            .slice(1)
            .map((cell, i) => {
              const header = cleanHeaders[i + 1];
              return cell && header ? `${header}: ${cell}` : cell;
            })
            .filter(Boolean)
            .join(", ");
          return details ? `${lead}. ${details}` : lead;
        })
        .filter(Boolean);
      if (spokenRows.length > 0) {
        sections.push(spokenRows.join(". "));
      }
      continue;
    }

    // Headings
    if (trimmed.startsWith("###")) {
      const clean = stripInlineMarkdown(trimmed.replace(/^###\s*/, ""));
      if (clean) sections.push(clean);
      continue;
    }
    if (trimmed.startsWith("##")) {
      const clean = stripInlineMarkdown(trimmed.replace(/^##\s*/, ""));
      if (clean) sections.push(clean);
      continue;
    }

    // Blockquotes
    if (trimmed.startsWith(">")) {
      const clean = stripInlineMarkdown(
        trimmed
          .replace(/^>\s*/, "")
          .replace(/^["\u201C\u201D]|["\u201C\u201D]$/g, "")
      );
      if (clean) sections.push(clean);
      continue;
    }

    // Bullet lists
    if (trimmed.startsWith("-")) {
      const items = trimmed
        .split("\n")
        .map((line) => stripInlineMarkdown(line.replace(/^-\s*/, "")))
        .filter(Boolean);
      if (items.length > 0) {
        sections.push(items.join(". "));
      }
      continue;
    }

    // Numbered lists
    const lines = trimmed
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length > 0 && lines.every((l) => /^\d+\.\s+/.test(l))) {
      const items = lines
        .map((line) => stripInlineMarkdown(line.replace(/^\d+\.\s+/, "")))
        .filter(Boolean);
      if (items.length > 0) {
        sections.push(items.join(". "));
      }
      continue;
    }

    // Standard paragraph
    const clean = stripInlineMarkdown(trimmed);
    if (clean) sections.push(clean);
  }

  return sections;
}

function renderInlineItalics(text: string) {
  const italicParts = text.split(/(\*[^*\s][^*]*?\*)/g);
  return italicParts.map((segment, idx) => {
    if (segment.startsWith("*") && segment.endsWith("*") && segment.length > 2) {
      return (
        <em key={idx} className="italic">
          {segment.slice(1, -1)}
        </em>
      );
    }
    return segment;
  });
}

function renderFormattedText(text: string) {
  // Regex parsing for bold **text** (including nested *italic*), inline links [text](url), and italic *text*
  const regex = /(\*\*.*?\*\*|\[[^\]]+?\]\([^)]+?\)|\*[^*\s][^*]*?\*)/g;
  const parts = text.split(regex);

  return parts.map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-bold text-text-light">
          {renderInlineItalics(part.slice(2, -2))}
        </strong>
      );
    }

    if (
      part.startsWith("*") &&
      part.endsWith("*") &&
      !part.startsWith("**") &&
      part.length > 2
    ) {
      return (
        <em key={index} className="italic text-text-primary">
          {part.slice(1, -1)}
        </em>
      );
    }

    const linkMatch = part.match(/^\[(.*?)\]\((.*?)\)$/);
    if (linkMatch) {
      const linkText = linkMatch[1];
      const rawHref = linkMatch[2].trim();

      // Block dangerous URL schemes (XSS prevention)
      if (/^(javascript|data|vbscript):/i.test(rawHref)) {
        return <span key={index}>{linkText}</span>;
      }

      // External link check: http, https, or protocol-relative (//)
      const isExternal = /^https?:\/\//i.test(rawHref) || rawHref.startsWith("//");

      if (isExternal) {
        return (
          <a
            key={index}
            href={rawHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent font-semibold underline underline-offset-2 hover:text-accent-dark transition-colors"
          >
            {linkText}
          </a>
        );
      }

      return (
        <Link
          key={index}
          href={rawHref}
          className="text-accent font-semibold underline underline-offset-2 hover:text-accent-dark transition-colors"
        >
          {linkText}
        </Link>
      );
    }

    return part;
  });
}

export default function ArticleBody({ content, readTime }: ArticleBodyProps) {
  const articleRef = useRef<HTMLDivElement>(null);
  const closeLightboxBtnRef = useRef<HTMLButtonElement>(null);
  const speechSessionRef = useRef<number>(0);
  const speechRateRef = useRef<PlaybackRate>(1);

  const pathname = usePathname();
  const shouldReduceMotion = useReducedMotion();

  const [isMounted, setIsMounted] = useState(false);

  // Audio Reader state
  const [speechSupported, setSpeechSupported] = useState(false);
  const [speechStatus, setSpeechStatus] = useState<SpeechStatus>("idle");
  const [speechRate, setSpeechRate] = useState<PlaybackRate>(1);
  const [currentSectionIndex, setCurrentSectionIndex] = useState(0);

  // Reader Typography Size state
  const [fontSize, setFontSize] = useState<ReaderFontSize>("base");

  // Save Article state
  const [isSaved, setIsSaved] = useState(false);

  // Mobile Collapsible TOC state
  const [isMobileTocOpen, setIsMobileTocOpen] = useState(false);

  // Fullscreen Image Lightbox state
  const [lightboxImage, setLightboxImage] = useState<ArticleFigure | null>(null);

  // Reader Verdict Poll state
  const [userVote, setUserVote] = useState<VerdictOptionId | null>(null);

  // Resolve current article via pathname slug
  const slug = useMemo(() => {
    if (!pathname) return "";
    const segments = pathname.split("/").filter(Boolean);
    return segments[segments.length - 1] ?? "";
  }, [pathname]);

  const currentArticle = useMemo(
    () => (slug ? getArticleBySlug(slug) : undefined),
    [slug]
  );

  const pollKey = useMemo(
    () => slug || `article-${hashString(content.slice(0, 120))}`,
    [slug, content]
  );

  // Parse markdown blocks once per content change
  const paragraphs = useMemo(
    () => content.split("\n\n").filter((p) => p.trim() !== ""),
    [content]
  );

  const readableSections = useMemo(
    () => extractReadableSections(paragraphs),
    [paragraphs]
  );

  const headings = useMemo<TocHeading[]>(() => {
    const extracted: TocHeading[] = [];
    for (const block of paragraphs) {
      const trimmed = block.trim();
      if (trimmed.startsWith("###")) {
        const text = trimmed.replace(/^###\s*/, "").trim();
        if (text) extracted.push({ id: slugify(text), text, level: 3 });
      } else if (trimmed.startsWith("##")) {
        const text = trimmed.replace(/^##\s*/, "").trim();
        if (text) extracted.push({ id: slugify(text), text, level: 2 });
      }
    }
    return extracted;
  }, [paragraphs]);

  const articleFigures = useMemo<ArticleFigure[]>(() => {
    const figures: ArticleFigure[] = [];
    for (const block of paragraphs) {
      const trimmed = block.trim();
      const imgMatch = trimmed.match(/^!\[(.*?)\]\((.*?)\)$/);
      if (imgMatch) {
        const rawAlt = imgMatch[1];
        const src = imgMatch[2];
        const [captionPart, courtesyPart] = rawAlt.split("|").map((s) => s.trim());
        figures.push({
          src,
          caption: captionPart || "Vehicle Showcase",
          courtesy: courtesyPart || "Picture courtesy of Manufacturer",
        });
      }
    }
    return figures;
  }, [paragraphs]);

  const baseVerdictCounts = useMemo(
    () => getSeededVerdictCounts(pollKey),
    [pollKey]
  );

  const verdictTotals = useMemo(() => {
    const counts: Record<VerdictOptionId, number> = {
      ...baseVerdictCounts,
    };
    if (userVote) {
      counts[userVote] += 1;
    }
    const totalVotes = Object.values(counts).reduce((sum, val) => sum + val, 0);
    return { counts, totalVotes };
  }, [baseVerdictCounts, userVote]);

  // Mount hydration: speech feature detection + persisted font size
  useEffect(() => {
    setIsMounted(true);

    if (
      typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      typeof SpeechSynthesisUtterance !== "undefined"
    ) {
      setSpeechSupported(true);
    }

    try {
      const storedSize = window.localStorage.getItem(FONT_SIZE_STORAGE_KEY);
      if (isReaderFontSize(storedSize)) {
        setFontSize(storedSize);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  // Hydrate & sync saved article bookmark across tabs and components
  useEffect(() => {
    const articleId = currentArticle?.id;
    if (!articleId) {
      setIsSaved(false);
      return;
    }

    const syncSaved = () => {
      const ids = readSavedArticleIds();
      setIsSaved(ids.includes(articleId));
    };

    syncSaved();

    const handleStorage = (event: StorageEvent) => {
      if (event.key === SAVED_ARTICLES_KEY || event.key === null) {
        syncSaved();
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(SAVED_ARTICLES_EVENT, syncSaved);

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(SAVED_ARTICLES_EVENT, syncSaved);
    };
  }, [currentArticle?.id]);

  // Hydrate poll vote per article slug
  useEffect(() => {
    const votes = readPollVotes();
    setUserVote(votes[pollKey] ?? null);
  }, [pollKey]);

  // Cancel speech synthesis and reset transient UI state cleanly on unmount or article content change
  useEffect(() => {
    setSpeechStatus("idle");
    setCurrentSectionIndex(0);
    setIsMobileTocOpen(false);
    setLightboxImage(null);

    return () => {
      speechSessionRef.current += 1;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [content]);

  // Lightbox keyboard shortcuts (Escape, ArrowLeft, ArrowRight) & body scroll lock
  useEffect(() => {
    if (!lightboxImage) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => {
      closeLightboxBtnRef.current?.focus();
    }, 30);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setLightboxImage(null);
      } else if (articleFigures.length > 1 && event.key === "ArrowRight") {
        event.preventDefault();
        const currentIdx = articleFigures.findIndex(
          (fig) => fig.src === lightboxImage.src && fig.caption === lightboxImage.caption
        );
        if (currentIdx !== -1) {
          setLightboxImage(articleFigures[(currentIdx + 1) % articleFigures.length]);
        }
      } else if (articleFigures.length > 1 && event.key === "ArrowLeft") {
        event.preventDefault();
        const currentIdx = articleFigures.findIndex(
          (fig) => fig.src === lightboxImage.src && fig.caption === lightboxImage.caption
        );
        if (currentIdx !== -1) {
          setLightboxImage(
            articleFigures[(currentIdx - 1 + articleFigures.length) % articleFigures.length]
          );
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [lightboxImage, articleFigures]);

  // Web Speech API Audio Reader controls
  const startSpeakingFrom = useCallback(
    (startIndex: number, rate: PlaybackRate) => {
      if (
        typeof window === "undefined" ||
        !("speechSynthesis" in window) ||
        typeof SpeechSynthesisUtterance === "undefined"
      ) {
        return;
      }

      const synth = window.speechSynthesis;

      const runSection = (index: number, activeRate: PlaybackRate) => {
        if (index < 0 || index >= readableSections.length) {
          speechSessionRef.current += 1;
          synth.cancel();
          setSpeechStatus("idle");
          setCurrentSectionIndex(0);
          return;
        }

        const sessionId = ++speechSessionRef.current;
        if (synth.speaking || synth.pending) {
          synth.cancel();
        }

        const utterance = new SpeechSynthesisUtterance(readableSections[index]);
        utterance.rate = activeRate;
        utterance.lang = "en-US";

        utterance.onstart = () => {
          if (speechSessionRef.current !== sessionId) return;
          setCurrentSectionIndex(index);
          setSpeechStatus("playing");
        };

        utterance.onend = () => {
          if (speechSessionRef.current !== sessionId) return;
          const nextIndex = index + 1;
          if (nextIndex < readableSections.length) {
            runSection(nextIndex, speechRateRef.current);
          } else {
            setSpeechStatus("idle");
            setCurrentSectionIndex(0);
          }
        };

        utterance.onerror = (event) => {
          if (speechSessionRef.current !== sessionId) return;
          if (event.error === "canceled" || event.error === "interrupted") return;
          setSpeechStatus("idle");
        };

        setCurrentSectionIndex(index);
        setSpeechStatus("playing");
        synth.speak(utterance);
      };

      runSection(startIndex, rate);
    },
    [readableSections]
  );

  const handleTogglePlayPause = useCallback(() => {
    if (!speechSupported || readableSections.length === 0) return;
    const synth = window.speechSynthesis;

    if (speechStatus === "playing") {
      synth.pause();
      setSpeechStatus("paused");
      return;
    }

    if (speechStatus === "paused") {
      if (synth.paused) {
        synth.resume();
        setSpeechStatus("playing");
      } else {
        startSpeakingFrom(currentSectionIndex, speechRateRef.current);
      }
      return;
    }

    startSpeakingFrom(0, speechRateRef.current);
  }, [speechSupported, readableSections.length, speechStatus, currentSectionIndex, startSpeakingFrom]);

  const handleStopSpeech = useCallback(() => {
    speechSessionRef.current += 1;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeechStatus("idle");
    setCurrentSectionIndex(0);
  }, []);

  const handlePlaybackRateChange = useCallback(
    (nextRate: PlaybackRate) => {
      speechRateRef.current = nextRate;
      setSpeechRate(nextRate);

      if (!speechSupported) return;

      if (speechStatus === "playing") {
        startSpeakingFrom(currentSectionIndex, nextRate);
      } else if (speechStatus === "paused") {
        // Reset pending utterance so Resume restarts this section at the new rate
        speechSessionRef.current += 1;
        window.speechSynthesis.cancel();
      }
    },
    [speechSupported, speechStatus, currentSectionIndex, startSpeakingFrom]
  );

  // Typography scale handler
  const handleFontSizeChange = useCallback((nextSize: ReaderFontSize) => {
    setFontSize(nextSize);
    try {
      window.localStorage.setItem(FONT_SIZE_STORAGE_KEY, nextSize);
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, []);

  // Save article to reading list handler
  const handleToggleSaveArticle = useCallback(() => {
    const articleId = currentArticle?.id;
    if (!articleId || typeof window === "undefined") return;

    const existing = readSavedArticleIds();
    const alreadySaved = existing.includes(articleId);
    const next = alreadySaved
      ? existing.filter((id) => id !== articleId)
      : [articleId, ...existing];

    try {
      window.localStorage.setItem(SAVED_ARTICLES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota or private-mode errors
    }

    setIsSaved(!alreadySaved);

    window.dispatchEvent(
      new CustomEvent(SAVED_ARTICLES_EVENT, {
        detail: { savedIds: next, articleId, saved: !alreadySaved },
      })
    );

    try {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: SAVED_ARTICLES_KEY,
          newValue: JSON.stringify(next),
        })
      );
    } catch {
      // Fallback for browsers that disallow synthetic StorageEvent construction
    }
  }, [currentArticle?.id]);

  // Verdict poll vote handler
  const handleSelectVerdict = useCallback(
    (choiceId: VerdictOptionId) => {
      setUserVote(choiceId);
      if (typeof window === "undefined") return;
      try {
        const currentVotes = readPollVotes();
        const updatedVotes: Record<string, VerdictOptionId> = {
          ...currentVotes,
          [pollKey]: choiceId,
        };
        window.localStorage.setItem(POLL_STORAGE_KEY, JSON.stringify(updatedVotes));
      } catch {
        // Ignore storage errors
      }
    },
    [pollKey]
  );

  const scale = FONT_SCALE_STYLES[fontSize];
  const isSpeechActive = speechStatus === "playing" || speechStatus === "paused";
  const speechProgressPct =
    readableSections.length > 0
      ? Math.min(100, Math.round(((currentSectionIndex + 1) / readableSections.length) * 100))
      : 0;

  const activeLightboxIndex = useMemo(() => {
    if (!lightboxImage) return -1;
    return articleFigures.findIndex(
      (fig) => fig.src === lightboxImage.src && fig.caption === lightboxImage.caption
    );
  }, [lightboxImage, articleFigures]);

  return (
    <>
      <ReadingProgress articleRef={articleRef} readTime={readTime} />

      {/* Top Reader Utility Bar */}
      <section
        aria-label="Article reading controls"
        className="mb-10 rounded-2xl border border-border-custom bg-background/75 backdrop-blur-md shadow-lg overflow-hidden"
      >
        <div className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
          {/* Audio Reader Controls (Web Speech API) */}
          <div className="flex flex-wrap items-center gap-2">
            {speechSupported && readableSections.length > 0 ? (
              <>
                <button
                  type="button"
                  onClick={handleTogglePlayPause}
                  aria-pressed={speechStatus === "playing"}
                  aria-label={
                    speechStatus === "playing"
                      ? "Pause article audio reader"
                      : speechStatus === "paused"
                        ? "Resume article audio reader"
                        : "Listen to article"
                  }
                  className={clsx(
                    "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider border transition-all duration-200 cursor-pointer active:scale-95",
                    speechStatus === "playing"
                      ? "bg-accent text-white border-accent shadow-md shadow-accent/25"
                      : speechStatus === "paused"
                        ? "bg-accent/15 text-accent border-accent/40 hover:bg-accent/25"
                        : "bg-surface text-text-light border-border-custom hover:border-accent/60 hover:bg-surface-hover"
                  )}
                >
                  <span aria-hidden="true">
                    {speechStatus === "playing" ? "⏸" : "🔊"}
                  </span>
                  <span>
                    {speechStatus === "playing"
                      ? "Pause"
                      : speechStatus === "paused"
                        ? "Resume"
                        : "Listen"}
                  </span>
                </button>

                {isSpeechActive && (
                  <button
                    type="button"
                    onClick={handleStopSpeech}
                    aria-label="Stop article audio reader"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-surface text-text-muted hover:text-text-light border border-border-custom hover:border-accent/50 transition-all duration-200 cursor-pointer active:scale-95"
                  >
                    <span aria-hidden="true">■</span>
                    <span>Stop</span>
                  </button>
                )}

                <div
                  role="group"
                  aria-label="Audio playback speed"
                  className="inline-flex items-center rounded-xl bg-surface border border-border-custom p-0.5"
                >
                  {PLAYBACK_RATES.map((rate) => {
                    const isActive = speechRate === rate;
                    return (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => handlePlaybackRateChange(rate)}
                        aria-pressed={isActive}
                        aria-label={`Set playback speed to ${rate}x`}
                        className={clsx(
                          "px-2.5 py-1.5 rounded-lg text-[11px] font-bold tabular-nums transition-all duration-150 cursor-pointer",
                          isActive
                            ? "bg-accent text-white shadow-sm"
                            : "text-text-muted hover:text-text-light"
                        )}
                      >
                        {rate}x
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface border border-border-custom text-[11px] font-bold uppercase tracking-wider text-text-muted">
                <span className="w-1.5 h-1.5 rounded-full bg-accent" aria-hidden="true" />
                <span>Editorial Reader · {readTime}</span>
              </span>
            )}
          </div>

          {/* Right Controls: Typography Size + Save Article */}
          <div className="flex flex-wrap items-center gap-2.5 ml-auto">
            {/* Typography Size Controls */}
            <div
              role="group"
              aria-label="Article text size"
              className="inline-flex items-center rounded-xl bg-surface border border-border-custom p-0.5"
            >
              {FONT_SIZE_OPTIONS.map((opt) => {
                const isActive = fontSize === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleFontSizeChange(opt.value)}
                    aria-pressed={isActive}
                    aria-label={opt.ariaLabel}
                    className={clsx(
                      "min-w-[34px] px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition-all duration-150 cursor-pointer",
                      isActive
                        ? "bg-accent text-white shadow-sm"
                        : "text-text-muted hover:text-text-light"
                    )}
                  >
                    {opt.buttonLabel}
                  </button>
                );
              })}
            </div>

            {/* Save Article to Reading List */}
            {currentArticle && (
              <button
                type="button"
                onClick={handleToggleSaveArticle}
                aria-pressed={isSaved}
                aria-label={
                  isSaved
                    ? `Remove "${currentArticle.title}" from Reading List`
                    : `Save "${currentArticle.title}" to Reading List`
                }
                className={clsx(
                  "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider border transition-all duration-200 cursor-pointer active:scale-95",
                  isSaved
                    ? "bg-accent text-white border-accent shadow-md shadow-accent/25"
                    : "bg-surface text-text-light border-border-custom hover:border-accent/60 hover:bg-surface-hover"
                )}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill={isSaved ? "currentColor" : "none"}
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
                <span>{isSaved ? "Saved" : "Save"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Speaking Status Strip */}
        <AnimatePresence initial={false}>
          {isSpeechActive && (
            <m.div
              key="audio-status"
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden border-t border-border-custom/80 bg-surface/65"
            >
              <div
                aria-live="polite"
                className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2 text-text-light font-semibold">
                  <span
                    className={clsx(
                      "w-2 h-2 rounded-full",
                      speechStatus === "playing"
                        ? "bg-accent animate-pulse"
                        : "bg-accent-gold"
                    )}
                    aria-hidden="true"
                  />
                  <span className="tabular-nums">
                    Reading section {currentSectionIndex + 1} of {readableSections.length}
                  </span>
                  {speechStatus === "paused" && (
                    <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-accent-gold/15 text-accent-gold border border-accent-gold/30">
                      Paused
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5 flex-1 sm:flex-initial min-w-[120px] sm:w-40">
                  <div
                    className="h-1.5 flex-1 rounded-full bg-border-custom overflow-hidden"
                    aria-hidden="true"
                  >
                    <m.div
                      className="h-full rounded-full bg-gradient-to-r from-accent to-orange-500"
                      initial={false}
                      animate={{ width: `${speechProgressPct}%` }}
                      transition={{ duration: 0.25, ease: "easeOut" }}
                    />
                  </div>
                  <span className="text-[11px] font-bold text-text-muted tabular-nums">
                    {speechProgressPct}%
                  </span>
                </div>
              </div>
            </m.div>
          )}
        </AnimatePresence>

        {/* Mobile Collapsible Table of Contents (hidden on desktop where sidebar TOC lives) */}
        {headings.length > 0 && (
          <div className="lg:hidden border-t border-border-custom/80">
            <button
              type="button"
              onClick={() => setIsMobileTocOpen((prev) => !prev)}
              aria-expanded={isMobileTocOpen}
              aria-controls="mobile-article-toc"
              className="w-full px-4 py-3 flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-text-light hover:bg-surface-hover/60 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <span aria-hidden="true">📑</span>
                <span>Jump to Section ({headings.length})</span>
              </span>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className={clsx(
                  "text-accent transition-transform duration-200",
                  isMobileTocOpen && "rotate-180"
                )}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            <AnimatePresence initial={false}>
              {isMobileTocOpen && (
                <m.nav
                  id="mobile-article-toc"
                  aria-label="Article table of contents"
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden border-t border-border-custom/60 bg-surface/50"
                >
                  <ul className="px-4 py-3 space-y-1.5">
                    {headings.map((heading, i) => (
                      <li
                        key={`${heading.id}-${i}`}
                        className={heading.level === 3 ? "pl-4" : ""}
                      >
                        <a
                          href={`#${heading.id}`}
                          onClick={() => setIsMobileTocOpen(false)}
                          className={clsx(
                            "flex items-center gap-2 py-1.5 text-xs transition-colors hover:text-accent",
                            heading.level === 2
                              ? "font-semibold text-text-light"
                              : "font-medium text-text-muted"
                          )}
                        >
                          <span
                            className={clsx(
                              "rounded-full flex-shrink-0",
                              heading.level === 2
                                ? "w-1.5 h-1.5 bg-accent"
                                : "w-1 h-1 bg-text-muted/70"
                            )}
                            aria-hidden="true"
                          />
                          <span>{heading.text}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </m.nav>
              )}
            </AnimatePresence>
          </div>
        )}
      </section>

      {/* Main Article Prose Container */}
      <div
        ref={articleRef}
        className={clsx(scale.prose, "max-w-none text-text-primary transition-all duration-200")}
      >
        {paragraphs.map((paragraph, idx) => {
          const trimmed = paragraph.trim();

          // Image block: ![Caption | Picture courtesy of Source](url)
          const imgMatch = trimmed.match(/^!\[(.*?)\]\((.*?)\)$/);
          if (imgMatch) {
            const rawAlt = imgMatch[1];
            const src = imgMatch[2];
            const [captionPart, courtesyPart] = rawAlt.split("|").map((s) => s.trim());
            const caption = captionPart || "Vehicle Showcase";
            const courtesy = courtesyPart || "Picture courtesy of Manufacturer";

            return (
              <figure
                key={idx}
                className="my-10 overflow-hidden rounded-2xl border border-border-custom bg-surface shadow-2xl"
              >
                <button
                  type="button"
                  onClick={() => setLightboxImage({ src, caption, courtesy })}
                  aria-label={`Open fullscreen lightbox for ${caption}`}
                  className="group relative block w-full h-64 sm:h-80 md:h-[460px] bg-background cursor-zoom-in overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset"
                >
                  <Image
                    src={src}
                    alt={caption}
                    fill
                    className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] will-change-transform"
                    sizes="(max-width: 768px) 100vw, 850px"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-3.5 right-3.5 z-10 inline-flex items-center gap-1.5 rounded-full bg-black/75 backdrop-blur-md border border-white/20 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white opacity-90 sm:opacity-0 sm:group-hover:opacity-100 group-focus-visible:opacity-100 transition-all duration-200 sm:translate-y-1 sm:group-hover:translate-y-0 shadow-lg"
                  >
                    <span>🔍</span>
                    <span>Zoom</span>
                  </span>
                </button>
                <figcaption className="px-5 py-3.5 bg-surface/90 border-t border-border-custom flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <span className="text-text-light font-medium">{caption}</span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent tracking-wider uppercase bg-accent/10 px-2.5 py-0.5 rounded border border-accent/20 self-start sm:self-auto">
                    📷 {courtesy}
                  </span>
                </figcaption>
              </figure>
            );
          }

          // Markdown Pipe-Table block
          const parsedTable = parseMarkdownTable(trimmed);
          if (parsedTable) {
            return (
              <div
                key={idx}
                className="my-10 rounded-2xl border border-border-custom bg-background/70 backdrop-blur-md shadow-xl overflow-hidden"
              >
                <div className="overflow-x-auto smooth-scroll-surface">
                  <table className={clsx("w-full min-w-[640px] border-collapse", scale.table)}>
                    <thead className="bg-surface/95 border-b border-border-custom">
                      <tr>
                        {parsedTable.headers.map((header, hIdx) => {
                          const align = parsedTable.alignments[hIdx] ?? "left";
                          return (
                            <th
                              key={hIdx}
                              scope="col"
                              className={clsx(
                                "px-4 py-3.5 font-heading font-extrabold uppercase tracking-wider text-[11px] sm:text-xs text-text-light whitespace-nowrap border-r border-border-custom/40 last:border-r-0",
                                align === "center" && "text-center",
                                align === "right" && "text-right",
                                align === "left" && "text-left"
                              )}
                            >
                              {renderFormattedText(header)}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-custom/60">
                      {parsedTable.rows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className="transition-colors hover:bg-surface-hover/70 odd:bg-transparent even:bg-surface/40"
                        >
                          {row.map((cell, cIdx) => {
                            const align = parsedTable.alignments[cIdx] ?? "left";
                            return (
                              <td
                                key={cIdx}
                                className={clsx(
                                  "px-4 py-3.5 text-text-primary/90 align-top border-r border-border-custom/30 last:border-r-0 tabular-nums",
                                  cIdx === 0 && "font-medium text-text-light whitespace-nowrap",
                                  align === "center" && "text-center",
                                  align === "right" && "text-right",
                                  align === "left" && "text-left"
                                )}
                              >
                                {renderFormattedText(cell)}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="sm:hidden px-4 py-2 border-t border-border-custom/60 bg-surface/70 text-[10px] font-bold uppercase tracking-wider text-text-muted flex items-center justify-between">
                  <span>Spec Comparison Matrix</span>
                  <span aria-hidden="true">Swipe horizontally →</span>
                </div>
              </div>
            );
          }

          // H3 Heading with ID
          if (trimmed.startsWith("###")) {
            const headingText = trimmed.replace(/^###\s*/, "");
            const headingId = slugify(headingText);
            return (
              <h3
                key={idx}
                id={headingId}
                className={clsx(
                  "font-heading font-bold mt-10 mb-4 text-text-light flex items-center gap-2 scroll-mt-24 group",
                  scale.h3
                )}
              >
                <span className="w-2 h-2 rounded-full bg-accent inline-block flex-shrink-0" />
                <span>{headingText}</span>
                <a
                  href={`#${headingId}`}
                  className="opacity-0 group-hover:opacity-60 hover:!opacity-100 text-accent ml-2 text-sm transition-opacity"
                  aria-label={`Link to ${headingText}`}
                >
                  #
                </a>
              </h3>
            );
          }

          // H2 Heading with ID
          if (trimmed.startsWith("##")) {
            const headingText = trimmed.replace(/^##\s*/, "");
            const headingId = slugify(headingText);
            return (
              <h2
                key={idx}
                id={headingId}
                className={clsx(
                  "font-heading font-bold mt-12 mb-6 text-text-light pb-2 border-b border-border-custom/50 flex items-center justify-between scroll-mt-24 group",
                  scale.h2
                )}
              >
                <span>{headingText}</span>
                <a
                  href={`#${headingId}`}
                  className="opacity-0 group-hover:opacity-60 hover:!opacity-100 text-accent text-lg transition-opacity"
                  aria-label={`Link to ${headingText}`}
                >
                  #
                </a>
              </h2>
            );
          }

          // Blockquote
          if (trimmed.startsWith(">")) {
            return (
              <blockquote
                key={idx}
                className={clsx(
                  "border-l-[5px] border-accent pl-6 py-4 my-10 italic text-text-primary/95 bg-surface/70 rounded-r-2xl font-heading shadow-inner",
                  scale.blockquote
                )}
              >
                &ldquo;
                {renderFormattedText(
                  trimmed
                    .replace(/^>\s*/, "")
                    .replace(/^["\u201C\u201D]|["\u201C\u201D]$/g, "")
                )}
                &rdquo;
              </blockquote>
            );
          }

          // Bullet List
          if (trimmed.startsWith("-")) {
            const items = trimmed
              .split("\n")
              .map((i) => i.replace(/^-\s*/, "").trim())
              .filter(Boolean);
            return (
              <ul
                key={idx}
                className={clsx(
                  "list-disc pl-6 mb-8 space-y-2.5 text-text-primary/90",
                  scale.list
                )}
              >
                {items.map((item, i) => (
                  <li key={i} className="leading-relaxed">
                    {renderFormattedText(item)}
                  </li>
                ))}
              </ul>
            );
          }

          // Numbered Ordered List
          const trimmedLines = trimmed
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean);
          if (
            trimmedLines.length > 0 &&
            trimmedLines.every((line) => /^\d+\.\s+/.test(line))
          ) {
            const orderedItems = trimmedLines.map((line) =>
              line.replace(/^\d+\.\s+/, "").trim()
            );
            return (
              <ol
                key={idx}
                className={clsx(
                  "list-decimal pl-6 mb-8 space-y-2.5 text-text-primary/90",
                  scale.list
                )}
              >
                {orderedItems.map((item, i) => (
                  <li key={i} className="leading-relaxed">
                    {renderFormattedText(item)}
                  </li>
                ))}
              </ol>
            );
          }

          // Standard Paragraph
          return (
            <p
              key={idx}
              className={clsx("mb-8 text-text-primary/90", scale.paragraph)}
            >
              {renderFormattedText(trimmed)}
            </p>
          );
        })}
      </div>

      {/* End-of-Article Interactive Reader Verdict Poll */}
      <section
        aria-labelledby="reader-verdict-heading"
        className="mt-14 pt-8 border-t border-border-custom"
      >
        <div className="relative rounded-3xl border border-border-custom bg-background/80 backdrop-blur-md p-6 sm:p-8 shadow-xl overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent via-accent-gold to-accent-cyan"
          />

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-accent bg-accent/10 px-2.5 py-1 rounded-full border border-accent/25 mb-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-accent" aria-hidden="true" />
                Community Pulse
              </span>
              <h3
                id="reader-verdict-heading"
                className="font-heading text-2xl sm:text-3xl font-extrabold text-text-light tracking-tight"
              >
                Reader Verdict — What&apos;s Your Take?
              </h3>
              <p className="text-xs sm:text-sm text-text-muted mt-1">
                {userVote
                  ? "Vote recorded. Tap any verdict below to update your take."
                  : "Cast your vote to see how your verdict stacks up against Autovaly readers."}
              </p>
            </div>

            <div className="inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-2 rounded-xl bg-surface border border-border-custom text-xs">
              <span className="text-text-muted font-semibold uppercase tracking-wider text-[10px]">
                Total Votes
              </span>
              <span className="font-heading font-extrabold text-base text-text-light tabular-nums">
                {verdictTotals.totalVotes.toLocaleString("en-US")}
              </span>
            </div>
          </div>

          <div
            className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
            role="group"
            aria-label="Reader Verdict voting options"
          >
            {VERDICT_OPTIONS.map((option) => {
              const count = verdictTotals.counts[option.id];
              const pct =
                verdictTotals.totalVotes > 0
                  ? Math.round((count / verdictTotals.totalVotes) * 100)
                  : 0;
              const isSelected = userVote === option.id;

              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => handleSelectVerdict(option.id)}
                  aria-pressed={isSelected}
                  className={clsx(
                    "group relative text-left rounded-2xl border p-4 overflow-hidden transition-all duration-200 cursor-pointer will-change-transform active:scale-[0.985]",
                    isSelected
                      ? "bg-surface border-accent ring-1 ring-accent/50 shadow-lg shadow-accent/15"
                      : "bg-surface/75 border-border-custom hover:border-accent/55 hover:bg-surface-hover/80"
                  )}
                >
                  {/* Subtle animated fill backdrop */}
                  <m.div
                    aria-hidden="true"
                    className={clsx(
                      "pointer-events-none absolute inset-y-0 left-0 opacity-15",
                      isSelected ? "bg-accent" : "bg-text-muted/50"
                    )}
                    initial={false}
                    animate={{ width: `${pct}%` }}
                    transition={
                      shouldReduceMotion
                        ? { duration: 0.01 }
                        : { type: "spring", stiffness: 220, damping: 28 }
                    }
                  />

                  <div className="relative z-10">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="inline-flex items-center gap-2 font-heading font-bold text-base sm:text-lg text-text-light">
                        <span aria-hidden="true" className="text-xl leading-none">
                          {option.emoji}
                        </span>
                        <span>{option.label}</span>
                      </span>

                      <span className="inline-flex items-center gap-1.5 flex-shrink-0">
                        {isSelected && (
                          <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-accent text-white">
                            ✓ Your Take
                          </span>
                        )}
                        <span
                          className={clsx(
                            "font-heading font-extrabold text-base tabular-nums",
                            isSelected ? "text-accent" : "text-text-light"
                          )}
                        >
                          {pct}%
                        </span>
                      </span>
                    </div>

                    {/* Animated Progress Bar */}
                    <div
                      className="h-2 w-full rounded-full bg-background/90 border border-border-custom/60 overflow-hidden"
                      aria-hidden="true"
                    >
                      <m.div
                        className={clsx(
                          "h-full rounded-full bg-gradient-to-r",
                          option.accentBar
                        )}
                        initial={false}
                        animate={{ width: `${pct}%` }}
                        transition={
                          shouldReduceMotion
                            ? { duration: 0.01 }
                            : { type: "spring", stiffness: 220, damping: 28 }
                        }
                      />
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[11px] text-text-muted tabular-nums">
                      <span>{count.toLocaleString("en-US")} readers</span>
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity text-accent font-semibold">
                        {isSelected ? "Selected" : "Vote →"}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 120Hz Fullscreen Image Lightbox (portaled to body to sit above sticky nav/chrome) */}
      {isMounted &&
        createPortal(
          <AnimatePresence>
            {lightboxImage && (
              <m.div
                key="article-image-lightbox"
                role="dialog"
                aria-modal="true"
                aria-label={lightboxImage.caption}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{
                  duration: shouldReduceMotion ? 0.01 : 0.2,
                  ease: [0.16, 1, 0.3, 1],
                }}
                onClick={() => setLightboxImage(null)}
                className="fixed inset-0 z-[80] bg-black/90 backdrop-blur-xl flex flex-col items-center justify-center p-4 sm:p-8"
              >
                {/* Top Lightbox Chrome */}
                <div
                  className="w-full max-w-6xl flex items-center justify-between gap-4 mb-4"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-wider text-white/75">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15">
                      <span aria-hidden="true">🔍</span>
                      <span>High-Resolution View</span>
                    </span>
                    {articleFigures.length > 1 && activeLightboxIndex !== -1 && (
                      <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 tabular-nums">
                        {activeLightboxIndex + 1} / {articleFigures.length}
                      </span>
                    )}
                  </div>

                  <button
                    ref={closeLightboxBtnRef}
                    type="button"
                    onClick={() => setLightboxImage(null)}
                    aria-label="Close fullscreen image lightbox"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold uppercase tracking-wider transition-all duration-150 cursor-pointer active:scale-95"
                  >
                    <span>Close</span>
                    <span
                      className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded bg-white/15 text-white/80"
                      aria-hidden="true"
                    >
                      ESC
                    </span>
                    <span aria-hidden="true">✕</span>
                  </button>
                </div>

                {/* High-Res Image Stage */}
                <m.div
                  initial={
                    shouldReduceMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.94, y: 12 }
                  }
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={
                    shouldReduceMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.96, y: 8 }
                  }
                  transition={{
                    duration: shouldReduceMotion ? 0.01 : 0.24,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative w-full max-w-6xl flex flex-col items-center gpu-layer hardware-accelerated"
                >
                  <div className="relative w-full h-[62vh] sm:h-[72vh] rounded-2xl overflow-hidden bg-black/40 border border-white/10 shadow-2xl">
                    <Image
                      src={lightboxImage.src}
                      alt={lightboxImage.caption}
                      fill
                      quality={95}
                      priority
                      className="object-contain"
                      sizes="100vw"
                    />

                    {/* Prev / Next buttons when article has multiple figures */}
                    {articleFigures.length > 1 && activeLightboxIndex !== -1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage(
                              articleFigures[
                                (activeLightboxIndex - 1 + articleFigures.length) %
                                  articleFigures.length
                              ]
                            )
                          }
                          aria-label="Previous article image"
                          className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/20 flex items-center justify-center transition-all cursor-pointer active:scale-95"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage(
                              articleFigures[
                                (activeLightboxIndex + 1) % articleFigures.length
                              ]
                            )
                          }
                          aria-label="Next article image"
                          className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/20 flex items-center justify-center transition-all cursor-pointer active:scale-95"
                        >
                          →
                        </button>
                      </>
                    )}
                  </div>

                  {/* Lightbox Caption & Courtesy Footer */}
                  <div className="w-full mt-4 px-5 py-3.5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                    <p className="text-white font-medium leading-relaxed">
                      {lightboxImage.caption}
                    </p>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white tracking-wider uppercase bg-accent/90 px-3 py-1 rounded-full self-start sm:self-auto flex-shrink-0">
                      <span aria-hidden="true">📷</span>
                      <span>{lightboxImage.courtesy}</span>
                    </span>
                  </div>
                </m.div>
              </m.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
