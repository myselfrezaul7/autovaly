"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useGarage } from "@/lib/useGarage";
import { getAllArticles, getCategoryTagColor, formatDate } from "@/lib/content";
import type { Article } from "@/lib/types";
import Link from "next/link";
import Image from "next/image";
import TiltCard from "./ui/TiltCard";
import Price from "./ui/Price";
import { m, AnimatePresence } from "framer-motion";
import GarageVaultView from "./3d/GarageVaultView";

const SAVED_ARTICLES_KEY = "autovaly_saved_articles";
const SAVED_ARTICLES_EVENT = "autovaly-saved-articles-changed";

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

export default function GarageView() {
  const { garage, removeFromGarage } = useGarage();
  const [activeSection, setActiveSection] = useState<"vehicles" | "reading">("vehicles");
  const [savedArticleIds, setSavedArticleIds] = useState<string[]>([]);
  const [selectedForCompare, setSelectedForCompare] = useState<string[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [viewMode, setViewMode] = useState<"vault" | "grid">("vault");

  const allArticles = useMemo(() => getAllArticles(), []);

  useEffect(() => {
    setMounted(true);
    setSavedArticleIds(readSavedArticleIds());

    const syncSavedArticles = () => {
      setSavedArticleIds(readSavedArticleIds());
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === SAVED_ARTICLES_KEY || e.key === null) {
        syncSavedArticles();
      }
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(SAVED_ARTICLES_EVENT, syncSavedArticles);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(SAVED_ARTICLES_EVENT, syncSavedArticles);
    };
  }, []);

  const savedArticles = useMemo(() => {
    const byId = new Map<string, Article>(allArticles.map((a) => [a.id, a]));
    const bySlug = new Map<string, Article>(allArticles.map((a) => [a.slug, a]));
    const seen = new Set<string>();
    const resolved: Article[] = [];

    for (const savedKey of savedArticleIds) {
      const match = byId.get(savedKey) ?? bySlug.get(savedKey);
      if (match && !seen.has(match.id)) {
        seen.add(match.id);
        resolved.push(match);
      }
    }

    return resolved;
  }, [allArticles, savedArticleIds]);

  const removeSavedArticle = useCallback((articleId: string, articleSlug: string) => {
    const current = readSavedArticleIds();
    const next = current.filter((id) => id !== articleId && id !== articleSlug);
    try {
      window.localStorage.setItem(SAVED_ARTICLES_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota or private-mode errors
    }
    setSavedArticleIds(next);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(SAVED_ARTICLES_EVENT));
    }
  }, []);

  const toggleSelect = (slug: string) => {
    setSelectedForCompare((prev) => {
      if (prev.includes(slug)) {
        return prev.filter((s) => s !== slug);
      }
      if (prev.length >= 2) {
        return [prev[1], slug];
      }
      return [...prev, slug];
    });
  };

  const handleShareGarage = async () => {
    if (typeof window !== "undefined") {
      const shareUrl =
        garage.length >= 2
          ? `${window.location.origin}/compare/custom?a=${garage[0]?.slug}&b=${garage[1]?.slug}`
          : `${window.location.origin}/garage`;

      if (typeof navigator !== "undefined" && navigator.share) {
        try {
          await navigator.share({
            title: "My Autovaly Garage Fleet",
            text: `Check out my saved vehicle shortlist (${garage.length} vehicles) on Autovaly:`,
            url: shareUrl,
          });
          return;
        } catch {
          // Fall back to clipboard
        }
      }

      if (typeof navigator !== "undefined" && navigator.clipboard) {
        try {
          await navigator.clipboard.writeText(shareUrl);
          setCopiedLink(true);
          setTimeout(() => setCopiedLink(false), 2500);
        } catch {
          // ignore clipboard errors
        }
      }
    }
  };

  if (!mounted) {
    return (
      <div className="container mx-auto px-4 md:px-6 py-12 animate-pulse">
        <div className="h-8 w-48 bg-surface rounded-xl mb-4" />
        <div className="h-6 w-72 bg-surface rounded-xl mb-10" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-80 bg-surface rounded-2xl border border-border-custom" />
          ))}
        </div>
      </div>
    );
  }

  const compareSlugs =
    selectedForCompare.length === 2
      ? selectedForCompare
      : garage.slice(0, 2).map((v) => v.slug);

  const compareUrl = `/compare/custom?a=${compareSlugs[0]}&b=${compareSlugs[1]}`;

  return (
    <div className="container mx-auto px-4 md:px-6 py-12">
      {/* Header, Top-Level Personal Hub Switcher & Section Actions */}
      <div className="mb-10 pb-6 border-b border-border-custom space-y-6">
        {/* Sleek Top-Level Section Switcher */}
        <div
          role="tablist"
          aria-label="Personal Hub sections"
          className="inline-flex flex-wrap items-center gap-1.5 p-1.5 bg-surface border border-border-custom rounded-2xl shadow-lg"
        >
          <button
            id="tab-saved-vehicles"
            type="button"
            role="tab"
            aria-selected={activeSection === "vehicles"}
            aria-controls="panel-saved-vehicles"
            onClick={() => setActiveSection("vehicles")}
            className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-heading font-bold uppercase tracking-wider transition-all cursor-pointer touch-press active:scale-95 flex items-center gap-2 ${
              activeSection === "vehicles"
                ? "bg-accent text-white shadow-md shadow-accent/25"
                : "text-text-muted hover:text-text-light hover:bg-background/60"
            }`}
          >
            <span aria-hidden="true">🏎️</span>
            <span>Saved Vehicles ({garage.length})</span>
          </button>
          <button
            id="tab-reading-list"
            type="button"
            role="tab"
            aria-selected={activeSection === "reading"}
            aria-controls="panel-reading-list"
            onClick={() => setActiveSection("reading")}
            className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-heading font-bold uppercase tracking-wider transition-all cursor-pointer touch-press active:scale-95 flex items-center gap-2 ${
              activeSection === "reading"
                ? "bg-accent text-white shadow-md shadow-accent/25"
                : "text-text-muted hover:text-text-light hover:bg-background/60"
            }`}
          >
            <span aria-hidden="true">🔖</span>
            <span>Reading List ({savedArticles.length})</span>
          </button>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-accent bg-accent/10 px-3 py-1 rounded border border-accent/20 mb-2 inline-block">
              {activeSection === "vehicles"
                ? "Shortlist & Dream Fleet"
                : "Bookmarked Editorial Dossiers"}
            </span>
            <h2 className="text-3xl sm:text-4xl font-heading font-extrabold text-text-light">
              {activeSection === "vehicles"
                ? `My Saved Garage (${garage.length})`
                : `Saved Reading List (${savedArticles.length})`}
            </h2>
            <p className="text-xs text-text-muted mt-1">
              {activeSection === "vehicles"
                ? "Toggle between the executive Hypercar Showcase or traditional fleet grid overview."
                : "Road tests, EV benchmarks, and deep-dives synced automatically across your sessions."}
            </p>
          </div>

          {activeSection === "vehicles" ? (
            <div className="flex flex-wrap items-center gap-3">
              {/* View Mode Switcher */}
              <div className="flex items-center p-1 bg-surface border border-border-custom rounded-xl">
                <button
                  type="button"
                  onClick={() => setViewMode("vault")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    viewMode === "vault"
                      ? "bg-accent text-white shadow-md shadow-accent/20"
                      : "text-text-muted hover:text-text-light"
                  }`}
                >
                  🏛️ Showcase
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    viewMode === "grid"
                      ? "bg-accent text-white shadow-md shadow-accent/20"
                      : "text-text-muted hover:text-text-light"
                  }`}
                >
                  📋 Grid Fleet
                </button>
              </div>

              <button
                onClick={handleShareGarage}
                className="px-4 py-2.5 bg-surface border border-border-custom hover:border-accent text-text-light text-xs font-bold uppercase tracking-wider rounded-xl transition-all touch-press active:scale-95 cursor-pointer"
              >
                {copiedLink ? "✓ Link Copied!" : "📤 Share"}
              </button>

              {garage.length >= 2 && (
                <Link
                  href={compareUrl}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-accent hover:bg-accent/90 text-white font-heading font-bold text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-accent/25 transition-all touch-press active:scale-95"
                >
                  <span>Compare ({selectedForCompare.length === 2 ? "2 Selected" : "Top 2"})</span>
                  <span>⚔️</span>
                </Link>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/articles"
                className="px-4 py-2.5 bg-surface border border-border-custom hover:border-accent text-text-light text-xs font-bold uppercase tracking-wider rounded-xl transition-all touch-press active:scale-95"
              >
                📰 All Articles
              </Link>
              <Link
                href="/reviews"
                className="px-4 py-2.5 bg-surface border border-border-custom hover:border-accent text-text-light text-xs font-bold uppercase tracking-wider rounded-xl transition-all touch-press active:scale-95"
              >
                ⭐ Road Tests
              </Link>
            </div>
          )}
        </div>
      </div>

      {activeSection === "vehicles" ? (
        <div
          id="panel-saved-vehicles"
          role="tabpanel"
          aria-labelledby="tab-saved-vehicles"
        >
          {/* Main View Area: 3D Vault vs Grid Fleet */}
          {viewMode === "vault" ? (
            <div className="mb-12">
              <GarageVaultView
                garage={garage}
                selectedForCompare={selectedForCompare}
                onToggleCompare={toggleSelect}
                onRemoveVehicle={removeFromGarage}
              />
            </div>
          ) : garage.length === 0 ? (
            <div className="py-24 text-center flex flex-col items-center">
              <div className="w-24 h-24 rounded-3xl bg-surface border border-border-custom flex items-center justify-center mb-6 text-3xl shadow-xl">
                🏎️
              </div>
              <h2 className="text-3xl font-bold font-heading mb-3 text-text-light">
                Your Garage is Empty
              </h2>
              <p className="text-text-muted mb-8 max-w-md text-sm leading-relaxed">
                You haven&apos;t shortlisted any vehicles yet. Tap the bookmark icon on any vehicle to save and compare them here.
              </p>
              <Link
                href="/vehicles"
                className="px-8 py-3.5 bg-accent hover:bg-accent/90 text-white font-heading font-bold uppercase tracking-wider text-xs rounded-xl shadow-lg shadow-accent/25 transition-all touch-press active:scale-95"
              >
                Explore Vehicle Catalog →
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              <AnimatePresence>
                {garage.map((vehicle) => {
                  const isSelected = selectedForCompare.includes(vehicle.slug);
                  return (
                    <m.div
                      key={vehicle.id}
                      layout
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.2 }}
                    >
                      <TiltCard
                        className={`flex flex-col h-full overflow-hidden group transition-all duration-300 ${
                          isSelected ? "ring-2 ring-accent border-accent" : ""
                        }`}
                      >
                        <div
                          className="relative block h-44 w-full overflow-hidden"
                          style={{
                            background: `linear-gradient(135deg, ${vehicle.coverGradient.from}, ${vehicle.coverGradient.to})`,
                          }}
                        >
                          {vehicle.coverImage && (
                            <Image
                              src={vehicle.coverImage}
                              alt={vehicle.model}
                              fill
                              sizes="(max-width: 768px) 50vw, 25vw"
                              className="object-cover opacity-85 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500"
                            />
                          )}

                          <div className="absolute top-3 left-3 flex items-center gap-1.5">
                            <span className="bg-black/80 backdrop-blur-md px-2 py-0.5 rounded text-[10px] font-bold uppercase text-white">
                              {vehicle.fuelType}
                            </span>
                          </div>

                          {/* Compare Selection Checkbox */}
                          <button
                            type="button"
                            onClick={() => toggleSelect(vehicle.slug)}
                            className={`absolute top-3 right-3 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition-all cursor-pointer ${
                              isSelected
                                ? "bg-accent text-white shadow-lg"
                                : "bg-black/70 text-white/80 hover:bg-accent hover:text-white"
                            }`}
                          >
                            {isSelected ? "✓ Selected" : "+ Compare"}
                          </button>
                        </div>

                        <div className="p-5 flex-1 flex flex-col justify-between relative bg-surface">
                          <button
                            onClick={(e) => {
                              e.preventDefault();
                              removeFromGarage(vehicle.id);
                            }}
                            className="absolute right-4 top-4 w-7 h-7 rounded-full bg-background border border-border-custom flex items-center justify-center text-text-muted hover:text-accent hover:border-accent transition-all z-10 touch-press cursor-pointer text-xs"
                            aria-label="Remove from garage"
                            title="Remove from garage"
                          >
                            ✕
                          </button>

                          <Link href={`/vehicles/${vehicle.slug}`} className="flex-1 flex flex-col pr-6">
                            <div className="text-[11px] text-accent mb-0.5 font-bold uppercase tracking-wider">
                              {vehicle.make}
                            </div>
                            <h3 className="text-lg font-bold font-heading mb-2 group-hover:text-accent transition-colors truncate text-text-light">
                              {vehicle.model}
                            </h3>
                            <p className="text-xs text-text-muted line-clamp-1 mb-4">{vehicle.trim}</p>

                            <div className="flex justify-between items-center mt-auto pt-3 border-t border-border-custom/50">
                              <div className="text-[10px] uppercase font-bold text-text-muted">
                                Base MSRP
                              </div>
                              <Price
                                eurAmount={vehicle.priceEur}
                                usdAmount={vehicle.priceUsd}
                                className="font-bold text-sm tabular-nums text-text-light"
                              />
                            </div>
                          </Link>
                        </div>
                      </TiltCard>
                    </m.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>
      ) : (
        <div
          id="panel-reading-list"
          role="tabpanel"
          aria-labelledby="tab-reading-list"
        >
          {savedArticles.length === 0 ? (
            <div className="py-20 px-6 text-center flex flex-col items-center bg-surface/50 border border-border-custom rounded-3xl">
              <div
                className="w-24 h-24 rounded-3xl bg-surface border border-border-custom flex items-center justify-center mb-6 text-3xl shadow-xl"
                aria-hidden="true"
              >
                🔖
              </div>
              <h3 className="text-3xl font-bold font-heading mb-3 text-text-light">
                Your Reading List is Empty
              </h3>
              <p className="text-text-muted mb-8 max-w-md text-sm leading-relaxed">
                You haven&apos;t bookmarked any stories yet. Save road tests, EV benchmarks, and editorial deep-dives to read anytime from your personal hub.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/articles"
                  className="px-7 py-3.5 bg-accent hover:bg-accent/90 text-white font-heading font-bold uppercase tracking-wider text-xs rounded-xl shadow-lg shadow-accent/25 transition-all touch-press active:scale-95"
                >
                  Explore All Articles →
                </Link>
                <Link
                  href="/reviews"
                  className="px-7 py-3.5 bg-surface border border-border-custom hover:border-accent text-text-light font-heading font-bold uppercase tracking-wider text-xs rounded-xl shadow-md transition-all touch-press active:scale-95"
                >
                  Browse Expert Reviews →
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <AnimatePresence mode="popLayout">
                {savedArticles.map((article) => {
                  const categoryColorClass = getCategoryTagColor(article.category);
                  const badgeTextClass = article.category === "Industry" ? "" : "text-white";
                  return (
                    <m.article
                      key={article.id}
                      layout
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      transition={{ duration: 0.2 }}
                      className="group flex flex-col h-full bg-surface border border-border-custom hover:border-accent/60 rounded-2xl overflow-hidden shadow-lg hover:shadow-xl transition-all duration-300"
                    >
                      {/* Cover Image */}
                      <Link
                        href={`/articles/${article.slug}`}
                        className="relative block h-48 w-full overflow-hidden flex-shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${article.coverGradient.from}, ${article.coverGradient.to})`,
                        }}
                      >
                        {article.coverImage && (
                          <Image
                            src={article.coverImage}
                            alt={article.title}
                            fill
                            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                            className="object-cover opacity-90 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500"
                          />
                        )}
                        <div
                          className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent pointer-events-none"
                          aria-hidden="true"
                        />
                        <div className="absolute top-3 left-3 flex items-center gap-2">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-widest shadow-sm ${badgeTextClass} ${categoryColorClass}`}
                          >
                            {article.category}
                          </span>
                          {article.editorsPick && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/75 backdrop-blur-md border border-accent-gold/40 text-accent-gold text-[10px] font-bold uppercase tracking-wider">
                              ★ Pick
                            </span>
                          )}
                        </div>
                      </Link>

                      {/* Article Details & Actions */}
                      <div className="p-5 flex-1 flex flex-col">
                        <div className="flex items-center gap-2 text-xs text-text-muted mb-2.5 flex-wrap">
                          <span className="font-semibold text-text-light">
                            {article.author.name}
                          </span>
                          <span className="opacity-50" aria-hidden="true">
                            ·
                          </span>
                          <time dateTime={article.publishedAt}>
                            {formatDate(article.publishedAt)}
                          </time>
                          <span className="opacity-50" aria-hidden="true">
                            ·
                          </span>
                          <span>{article.readTime}</span>
                        </div>

                        <Link href={`/articles/${article.slug}`} className="block mb-2.5">
                          <h3 className="text-lg sm:text-xl font-heading font-bold leading-snug text-text-light group-hover:text-accent transition-colors line-clamp-2">
                            {article.title}
                          </h3>
                        </Link>

                        <p className="text-sm text-text-muted leading-relaxed line-clamp-3 mb-5 flex-1">
                          {article.excerpt}
                        </p>

                        <div className="mt-auto pt-4 border-t border-border-custom/60 flex items-center justify-between gap-3">
                          <Link
                            href={`/articles/${article.slug}`}
                            className="inline-flex items-center gap-1.5 text-xs font-heading font-bold uppercase tracking-wider text-accent hover:text-accent/80 transition-colors"
                          >
                            <span>Read Story</span>
                            <span aria-hidden="true">→</span>
                          </Link>

                          <button
                            type="button"
                            onClick={() => removeSavedArticle(article.id, article.slug)}
                            aria-label={`Remove "${article.title}" from reading list`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-background border border-border-custom hover:border-accent hover:text-accent text-text-muted text-[11px] font-bold uppercase tracking-wider transition-all touch-press active:scale-95 cursor-pointer"
                          >
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                              <line x1="9" y1="10" x2="15" y2="10" />
                            </svg>
                            <span>Remove Bookmark</span>
                          </button>
                        </div>
                      </div>
                    </m.article>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
