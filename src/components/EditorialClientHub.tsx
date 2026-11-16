"use client";

import { useState, useMemo, useEffect, useDeferredValue, useCallback } from "react";
import { m, useReducedMotion } from "framer-motion";
import clsx from "clsx";
import { Article, ArticleCategory, VehicleSegment } from "@/lib/types";
import { getCategoryTagColor } from "@/lib/content";
import ArticleCard from "@/components/ui/ArticleCard";

export interface EditorialClientHubProps {
  initialArticles: Article[];
  heading: string;
  subtitle?: string;
  badgeText?: string;
  showCategoryFilter?: boolean;
}

type CategoryFilter = "All" | ArticleCategory;
type SegmentFilter = "All" | VehicleSegment;
type SortOption = "latest" | "editors-pick" | "quickest" | "in-depth";

const SAVED_ARTICLES_KEY = "autovaly_saved_articles";
const ITEMS_PER_PAGE = 12;

const CATEGORY_OPTIONS: CategoryFilter[] = [
  "All",
  "EV",
  "Review",
  "News",
  "Comparison",
  "Industry",
];

const SEGMENT_OPTIONS: SegmentFilter[] = [
  "All",
  "EVs",
  "Sports Cars",
  "SUVs",
  "Sedans",
  "Trucks",
  "Luxury",
  "Hybrids",
  "Budget Picks",
];

function parseReadTimeMinutes(readTime: string): number {
  const match = readTime.match(/\d+/);
  return match ? parseInt(match[0], 10) : 0;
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

function matchesSearchQuery(article: Article, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  return (
    article.title.toLowerCase().includes(normalizedQuery) ||
    article.excerpt.toLowerCase().includes(normalizedQuery) ||
    article.author.name.toLowerCase().includes(normalizedQuery) ||
    article.category.toLowerCase().includes(normalizedQuery) ||
    article.segments.some((seg) => seg.toLowerCase().includes(normalizedQuery))
  );
}

export default function EditorialClientHub({
  initialArticles,
  heading,
  subtitle,
  badgeText,
  showCategoryFilter = false,
}: EditorialClientHubProps) {
  const shouldReduceMotion = useReducedMotion();

  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearch = useDeferredValue(searchQuery);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("All");
  const [activeSegment, setActiveSegment] = useState<SegmentFilter>("All");
  const [sortBy, setSortBy] = useState<SortOption>("latest");
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(ITEMS_PER_PAGE);
  const [savedIds, setSavedIds] = useState<string[]>([]);

  // Hydrate saved article IDs from localStorage & sync across browser tabs
  useEffect(() => {
    setSavedIds(readSavedArticleIds());

    const handleStorage = (e: StorageEvent) => {
      if (e.key === SAVED_ARTICLES_KEY || e.key === null) {
        setSavedIds(readSavedArticleIds());
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const savedIdSet = useMemo(() => new Set(savedIds), [savedIds]);

  const savedInFeedCount = useMemo(
    () => initialArticles.filter((a) => savedIdSet.has(a.id)).length,
    [initialArticles, savedIdSet]
  );

  const editorsPickCount = useMemo(
    () => initialArticles.filter((a) => a.editorsPick).length,
    [initialArticles]
  );

  const toggleSaveArticle = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>, articleId: string) => {
      e.preventDefault();
      e.stopPropagation();

      setSavedIds((prev) => {
        const exists = prev.includes(articleId);
        const next = exists
          ? prev.filter((id) => id !== articleId)
          : [articleId, ...prev];
        try {
          window.localStorage.setItem(SAVED_ARTICLES_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota or private-mode errors
        }
        return next;
      });
    },
    []
  );

  const normalizedQuery = deferredSearch.trim().toLowerCase();

  // Faceted counts for Category pills (respecting search, segment, and saved toggle)
  const categoryCounts = useMemo(() => {
    const counts: Record<CategoryFilter, number> = {
      All: 0,
      EV: 0,
      Review: 0,
      News: 0,
      Comparison: 0,
      Industry: 0,
    };

    for (const article of initialArticles) {
      if (showSavedOnly && !savedIdSet.has(article.id)) continue;
      if (activeSegment !== "All" && !article.segments.includes(activeSegment)) continue;
      if (!matchesSearchQuery(article, normalizedQuery)) continue;

      counts.All += 1;
      if (article.category in counts) {
        counts[article.category] += 1;
      }
    }
    return counts;
  }, [initialArticles, showSavedOnly, savedIdSet, activeSegment, normalizedQuery]);

  // Faceted counts for Segment pills (respecting search, category, and saved toggle)
  const segmentCounts = useMemo(() => {
    const counts: Record<string, number> = { All: 0 };
    for (const seg of SEGMENT_OPTIONS) {
      counts[seg] = 0;
    }

    for (const article of initialArticles) {
      if (showSavedOnly && !savedIdSet.has(article.id)) continue;
      if (showCategoryFilter && activeCategory !== "All" && article.category !== activeCategory) {
        continue;
      }
      if (!matchesSearchQuery(article, normalizedQuery)) continue;

      counts.All += 1;
      for (const seg of article.segments) {
        if (seg in counts) {
          counts[seg] += 1;
        }
      }
    }
    return counts;
  }, [
    initialArticles,
    showSavedOnly,
    savedIdSet,
    showCategoryFilter,
    activeCategory,
    normalizedQuery,
  ]);

  // Filtered and sorted articles
  const filteredArticles = useMemo(() => {
    const filtered = initialArticles.filter((article) => {
      if (showSavedOnly && !savedIdSet.has(article.id)) return false;
      if (showCategoryFilter && activeCategory !== "All" && article.category !== activeCategory) {
        return false;
      }
      if (activeSegment !== "All" && !article.segments.includes(activeSegment)) {
        return false;
      }
      if (!matchesSearchQuery(article, normalizedQuery)) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      const dateDiff =
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();

      if (sortBy === "editors-pick") {
        if (a.editorsPick !== b.editorsPick) {
          return a.editorsPick ? -1 : 1;
        }
        return dateDiff;
      }

      if (sortBy === "quickest") {
        const diff = parseReadTimeMinutes(a.readTime) - parseReadTimeMinutes(b.readTime);
        return diff !== 0 ? diff : dateDiff;
      }

      if (sortBy === "in-depth") {
        const diff = parseReadTimeMinutes(b.readTime) - parseReadTimeMinutes(a.readTime);
        return diff !== 0 ? diff : dateDiff;
      }

      return dateDiff;
    });
  }, [
    initialArticles,
    showSavedOnly,
    savedIdSet,
    showCategoryFilter,
    activeCategory,
    activeSegment,
    normalizedQuery,
    sortBy,
  ]);

  const isFiltering =
    normalizedQuery.length > 0 ||
    (showCategoryFilter && activeCategory !== "All") ||
    activeSegment !== "All" ||
    showSavedOnly;

  const displayedArticles = isFiltering
    ? filteredArticles
    : filteredArticles.slice(0, visibleCount);

  const remainingCount = Math.max(0, filteredArticles.length - visibleCount);

  const resetFilters = useCallback(() => {
    setSearchQuery("");
    setActiveCategory("All");
    setActiveSegment("All");
    setSortBy("latest");
    setShowSavedOnly(false);
    setVisibleCount(ITEMS_PER_PAGE);
  }, []);

  const handleCategoryChange = (cat: CategoryFilter) => {
    setActiveCategory(cat);
    setVisibleCount(ITEMS_PER_PAGE);
  };

  const handleSegmentChange = (seg: SegmentFilter) => {
    setActiveSegment(seg);
    setVisibleCount(ITEMS_PER_PAGE);
  };

  const handleToggleSavedOnly = () => {
    setShowSavedOnly((prev) => !prev);
    setVisibleCount(ITEMS_PER_PAGE);
  };

  return (
    <div className="w-full">
      {/* Editorial Hub Hero Header */}
      <header className="mb-8 pb-6 border-b border-border-custom flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          {badgeText && (
            <div className="mb-3">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-accent bg-accent/10 px-3 py-1 rounded-full border border-accent/25">
                <span className="w-1.5 h-1.5 rounded-full bg-accent" aria-hidden="true" />
                {badgeText}
              </span>
            </div>
          )}
          <h1 className="font-heading text-4xl md:text-5xl font-bold uppercase tracking-wider pl-4 border-l-4 border-accent text-text-light">
            {heading}
          </h1>
          {subtitle && (
            <p className="text-sm sm:text-base text-text-muted max-w-2xl mt-3 leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        {/* Compact Editorial Telemetry Strip */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="px-3.5 py-2 rounded-xl bg-surface border border-border-custom flex items-center gap-2">
            <span className="text-text-muted font-semibold uppercase tracking-wider text-[10px]">
              Stories
            </span>
            <span className="font-heading font-extrabold text-base text-text-light tabular-nums">
              {initialArticles.length}
            </span>
          </div>
          <div className="px-3.5 py-2 rounded-xl bg-surface border border-border-custom flex items-center gap-2">
            <span className="text-text-muted font-semibold uppercase tracking-wider text-[10px]">
              Editor&apos;s Picks
            </span>
            <span className="font-heading font-extrabold text-base text-accent-gold tabular-nums">
              {editorsPickCount}
            </span>
          </div>
          <button
            type="button"
            onClick={handleToggleSavedOnly}
            aria-pressed={showSavedOnly}
            className={clsx(
              "px-3.5 py-2 rounded-xl border flex items-center gap-2 transition-all duration-200 cursor-pointer will-change-transform active:scale-95",
              showSavedOnly
                ? "bg-accent text-white border-accent shadow-lg shadow-accent/25"
                : "bg-surface border-border-custom hover:border-accent/60 text-text-light"
            )}
          >
            <span aria-hidden="true">🔖</span>
            <span className="font-bold uppercase tracking-wider text-[11px]">
              Saved ({savedInFeedCount})
            </span>
          </button>
        </div>
      </header>

      {/* Real-Time Search, Filters & Sort Controls */}
      <section
        aria-label="Article search and filters"
        className="bg-surface/90 border border-border-custom rounded-3xl p-4 sm:p-5 mb-8 shadow-xl space-y-4"
      >
        {/* Top Row: Search Input + Saved Filter Pill + Sort Dropdown */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="relative flex-1">
            <label htmlFor="editorial-search-input" className="sr-only">
              Search articles by title, excerpt, author, category, or vehicle segment
            </label>
            <input
              id="editorial-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(ITEMS_PER_PAGE);
              }}
              placeholder="Search headlines, excerpts, authors, EVs, sports cars..."
              className="w-full pl-10 pr-10 py-3 rounded-xl bg-background border border-border-custom text-sm text-text-light placeholder:text-text-muted/65 focus:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 transition-colors"
            />
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setVisibleCount(ITEMS_PER_PAGE);
                }}
                aria-label="Clear search query"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-surface hover:bg-surface-hover text-text-muted hover:text-text-light text-xs font-bold flex items-center justify-center cursor-pointer transition-colors"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
            {/* Saved Reading List Pill */}
            <button
              type="button"
              onClick={handleToggleSavedOnly}
              aria-pressed={showSavedOnly}
              className={clsx(
                "px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-wider whitespace-nowrap border transition-all duration-200 flex items-center gap-1.5 cursor-pointer will-change-transform active:scale-95",
                showSavedOnly
                  ? "bg-accent text-white border-accent shadow-lg shadow-accent/25"
                  : "bg-background text-text-muted hover:text-text-light border-border-custom hover:border-accent/50"
              )}
            >
              <span aria-hidden="true">🔖</span>
              <span>Saved ({savedInFeedCount})</span>
            </button>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-2 flex-1 sm:flex-initial">
              <label
                htmlFor="editorial-sort-select"
                className="text-[11px] font-bold uppercase tracking-wider text-text-muted whitespace-nowrap hidden sm:inline"
              >
                Sort:
              </label>
              <select
                id="editorial-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="Sort articles"
                className="w-full sm:w-auto px-3.5 py-3 rounded-xl bg-background border border-border-custom text-xs font-bold text-text-light focus:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 cursor-pointer"
              >
                <option value="latest">Latest First</option>
                <option value="editors-pick">Editor&apos;s Picks First</option>
                <option value="quickest">Quickest Read</option>
                <option value="in-depth">In-Depth Reads</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Filter Pills (shown when showCategoryFilter is true) */}
        {showCategoryFilter && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-3 border-t border-border-custom/60">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted sm:w-20 flex-shrink-0">
              Category
            </span>
            <div
              className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 hide-scrollbar touch-pan-x"
              role="group"
              aria-label="Filter by article category"
            >
              {CATEGORY_OPTIONS.map((category) => {
                const isActive = activeCategory === category;
                const count = categoryCounts[category] ?? 0;
                const activeTagColor =
                  category === "All" ? "bg-accent text-white" : getCategoryTagColor(category);

                return (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleCategoryChange(category)}
                    className={clsx(
                      "flex-shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider whitespace-nowrap border transition-all duration-200 flex items-center gap-1.5 cursor-pointer will-change-transform active:scale-95",
                      isActive
                        ? `${activeTagColor} border-transparent shadow-md`
                        : "bg-background text-text-muted hover:text-text-light border-border-custom hover:border-accent/50"
                    )}
                  >
                    <span>{category}</span>
                    <span
                      className={clsx(
                        "text-[10px] px-1.5 py-0.2 rounded-full font-extrabold tabular-nums",
                        isActive
                          ? category === "Industry"
                            ? "bg-black/15 text-black"
                            : "bg-white/20 text-white"
                          : "bg-surface text-text-muted"
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Horizontally Scrollable Segment Filter Pills */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-3 border-t border-border-custom/60">
          <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted sm:w-20 flex-shrink-0">
            Segment
          </span>
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1 hide-scrollbar touch-pan-x"
            role="group"
            aria-label="Filter by vehicle segment"
          >
            {SEGMENT_OPTIONS.map((segment) => {
              const isActive = activeSegment === segment;
              const count = segmentCounts[segment] ?? 0;

              return (
                <button
                  key={segment}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleSegmentChange(segment)}
                  className={clsx(
                    "flex-shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold uppercase tracking-wider whitespace-nowrap border transition-all duration-200 flex items-center gap-1.5 cursor-pointer will-change-transform active:scale-95",
                    isActive
                      ? "bg-accent text-white border-accent shadow-md shadow-accent/20"
                      : "bg-background text-text-muted hover:text-text-light border-border-custom hover:border-accent/50"
                  )}
                >
                  <span>{segment}</span>
                  <span
                    className={clsx(
                      "text-[10px] px-1.5 py-0.2 rounded-full font-extrabold tabular-nums",
                      isActive ? "bg-white/20 text-white" : "bg-surface text-text-muted"
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Active Result Status & Quick Clear */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 mb-6"
        aria-live="polite"
      >
        <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
          Showing{" "}
          <span className="text-accent font-extrabold tabular-nums">
            {displayedArticles.length}
          </span>{" "}
          of{" "}
          <span className="text-text-light font-extrabold tabular-nums">
            {filteredArticles.length}
          </span>{" "}
          {showSavedOnly ? "saved" : "matching"} article
          {filteredArticles.length === 1 ? "" : "s"}
        </p>

        {isFiltering && (
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-bold uppercase tracking-wider text-accent hover:underline cursor-pointer"
          >
            Reset Filters ✕
          </button>
        )}
      </div>

      {/* Articles Grid or Empty State */}
      {displayedArticles.length === 0 ? (
        <div className="text-center py-16 px-6 bg-surface border border-border-custom rounded-3xl shadow-xl">
          <div className="text-4xl mb-3" aria-hidden="true">
            {showSavedOnly ? "🔖" : "📰"}
          </div>
          <h2 className="font-heading text-2xl font-bold text-text-light mb-2">
            {showSavedOnly && savedInFeedCount === 0
              ? "Your Saved Reading List is empty"
              : "No articles match your filters"}
          </h2>
          <p className="text-sm text-text-muted max-w-md mx-auto mb-6">
            {showSavedOnly && savedInFeedCount === 0
              ? "Tap the bookmark icon on any article card to save stories for offline and cross-tab reading."
              : "Try broadening your search terms, switching vehicle segments, or resetting active filters."}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-6 py-3 rounded-xl bg-accent hover:bg-accent-dark text-white text-xs font-bold uppercase tracking-wider shadow-lg shadow-accent/25 transition-all will-change-transform hover:-translate-y-0.5 active:scale-95 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {displayedArticles.map((article, idx) => {
              const isSaved = savedIdSet.has(article.id);
              return (
                <m.div
                  key={article.id}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.25,
                    delay: Math.min(idx * 0.025, 0.18),
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="relative contain-card will-change-transform"
                >
                  <ArticleCard article={article} variant="large" />

                  {article.editorsPick && (
                    <span className="pointer-events-none absolute top-3 left-3 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-accent-gold/40 text-accent-gold text-[10px] font-extrabold uppercase tracking-wider">
                      <span aria-hidden="true">★</span> Editor&apos;s Pick
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={(e) => toggleSaveArticle(e, article.id)}
                    aria-label={
                      isSaved
                        ? `Remove "${article.title}" from Saved Reading List`
                        : `Save "${article.title}" to Reading List`
                    }
                    aria-pressed={isSaved}
                    title={isSaved ? "Saved in Reading List" : "Save to Reading List"}
                    className={clsx(
                      "absolute top-3 right-3 z-20 w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md border transition-all duration-200 will-change-transform hover:scale-105 active:scale-95 cursor-pointer",
                      isSaved
                        ? "bg-accent border-accent text-white shadow-lg shadow-accent/35"
                        : "bg-black/65 border-white/15 text-white/85 hover:text-white hover:bg-black/90 hover:border-accent/60"
                    )}
                  >
                    <svg
                      width="15"
                      height="15"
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
                  </button>
                </m.div>
              );
            })}
          </div>

          {/* Progressive Display Load More */}
          {!isFiltering && remainingCount > 0 && (
            <div className="flex justify-center mt-12">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + ITEMS_PER_PAGE)}
                className="px-8 py-3.5 bg-surface border border-border-custom hover:border-accent hover:bg-surface-hover text-text-light font-heading font-bold uppercase tracking-wider text-xs sm:text-sm rounded-xl shadow-lg transition-all duration-200 will-change-transform hover:-translate-y-0.5 active:scale-95 cursor-pointer"
              >
                Load More ({remainingCount} remaining) ↓
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
