"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { m, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { getAllVehicles, searchArticles, searchVehicles } from "@/lib/content";
import { Article, Vehicle } from "@/lib/types";
import { useCurrency } from "@/lib/currency-context";
import { useUnits } from "@/lib/units-context";
import { useTheme } from "@/lib/theme-context";
import { useRecentlyViewed } from "@/lib/useRecentlyViewed";
import Price from "./ui/Price";
import SearchResults, { MAX_ARTICLE_RESULTS, MAX_VEHICLE_RESULTS } from "./ui/SearchResults";

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const TRENDING_SEARCHES = [
  "Porsche Taycan",
  "Xiaomi SU7",
  "Ferrari F40",
  "Rivian R1S",
  "McLaren F1",
] as const;

function matchVehiclesSmart(query: string): Vehicle[] {
  const direct = searchVehicles(query);
  const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (tokens.length <= 1) return direct;

  const seen = new Set(direct.map((v) => v.id));
  const extra = getAllVehicles().filter((v) => {
    if (seen.has(v.id)) return false;
    const haystack = `${v.make} ${v.model} ${v.trim} ${v.year} ${v.fuelType} ${v.bodyStyle} ${v.segments.join(" ")}`.toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
  return [...direct, ...extra];
}

export default function SearchModal({ isOpen, onClose }: SearchModalProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [articleResults, setArticleResults] = useState<Article[]>([]);
  const [vehicleResults, setVehicleResults] = useState<Vehicle[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [liveRecentlyViewed, setLiveRecentlyViewed] = useState<Vehicle[] | null>(null);

  const router = useRouter();
  const { currency, toggleCurrency } = useCurrency();
  const { units, toggleUnits } = useUnits();
  const { theme, toggleTheme } = useTheme();
  const { recentlyViewed } = useRecentlyViewed();

  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const displayedRecent = liveRecentlyViewed ?? recentlyViewed;

  const highHpVehicles = useMemo(
    () => getAllVehicles().filter((v) => v.specs.powerHp >= 600),
    []
  );

  // Focus input on open, refresh recently viewed, and lock body scroll
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
      const focusTimer = setTimeout(() => inputRef.current?.focus(), 50);

      try {
        const stored = localStorage.getItem("autovaly_recent_vehicles");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            setLiveRecentlyViewed(parsed as Vehicle[]);
          }
        }
      } catch {
        // ignore localStorage error
      }

      return () => {
        clearTimeout(focusTimer);
        document.body.style.overflow = "";
      };
    } else {
      document.body.style.overflow = "";
      setSearchQuery("");
      setArticleResults([]);
      setVehicleResults([]);
      setActiveIndex(-1);
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // Debounced search
  useEffect(() => {
    setActiveIndex(-1);
    if (searchQuery.trim().length > 0) {
      setIsTyping(true);
      if (searchTimeout.current) clearTimeout(searchTimeout.current);

      searchTimeout.current = setTimeout(() => {
        setArticleResults(searchArticles(searchQuery));
        setVehicleResults(matchVehiclesSmart(searchQuery));
        setIsTyping(false);
      }, 150);
    } else {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
      setArticleResults([]);
      setVehicleResults([]);
      setIsTyping(false);
    }
    return () => {
      if (searchTimeout.current) clearTimeout(searchTimeout.current);
    };
  }, [searchQuery]);

  // Escape key handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const navigableHrefs = useMemo(() => {
    const vHrefs = vehicleResults.slice(0, MAX_VEHICLE_RESULTS).map((v) => `/vehicles/${v.slug}`);
    const aHrefs = articleResults.slice(0, MAX_ARTICLE_RESULTS).map((a) => `/articles/${a.slug}`);
    return [...vHrefs, ...aHrefs];
  }, [vehicleResults, articleResults]);

  const handleSearchSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (activeIndex >= 0 && activeIndex < navigableHrefs.length) {
        router.push(navigableHrefs[activeIndex]);
        onClose();
        return;
      }
      if (searchQuery.trim()) {
        router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
        onClose();
      }
    },
    [activeIndex, navigableHrefs, searchQuery, router, onClose]
  );

  const handleInputKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (searchQuery.trim().length === 0 || navigableHrefs.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (prev < navigableHrefs.length - 1 ? prev + 1 : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          prev > 0 ? prev - 1 : prev === 0 ? -1 : navigableHrefs.length - 1
        );
      }
    },
    [searchQuery, navigableHrefs.length]
  );

  const handleLaunchMatchmaker = useCallback(() => {
    const specsEl = document.getElementById("specs");
    onClose();
    if (specsEl) {
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent("open-car-matchmaker"));
      }, 40);
    } else {
      try {
        sessionStorage.setItem("autovaly_open_matchmaker", "1");
      } catch {
        // ignore sessionStorage error
      }
      router.push("/#specs");
    }
  }, [onClose, router]);

  const handleRandomShowdown = useCallback(() => {
    const pool = highHpVehicles.length >= 2 ? highHpVehicles : getAllVehicles();
    if (pool.length < 2) return;
    const idxA = Math.floor(Math.random() * pool.length);
    let idxB = Math.floor(Math.random() * (pool.length - 1));
    if (idxB >= idxA) idxB += 1;
    const carA = pool[idxA];
    const carB = pool[idxB];
    onClose();
    router.push(`/compare/custom?a=${carA.slug}&b=${carB.slug}`);
  }, [highHpVehicles, onClose, router]);

  const handleTrendingClick = useCallback((term: string) => {
    setSearchQuery(term);
    setActiveIndex(-1);
    inputRef.current?.focus();
  }, []);

  const hasQuery = searchQuery.trim().length > 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 bg-background/95 backdrop-blur-2xl flex flex-col items-center pt-[8vh] md:pt-[11vh] pb-10 px-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Site Search Modal"
        >
          <button
            onClick={onClose}
            className="absolute top-6 right-6 p-2 text-text-light hover:text-accent cursor-pointer transition-colors"
            aria-label="Close search dialog"
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>

          <m.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.08, duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-2xl relative"
          >
            <form onSubmit={handleSearchSubmit}>
              <div className="flex items-center border-b-2 border-border-custom focus-within:border-accent transition-colors pb-4">
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="mr-4 text-accent flex-shrink-0"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.35-4.35" />
                </svg>
                <label htmlFor="modal-search-input" className="sr-only">
                  Search vehicles, articles, and specs
                </label>
                <input
                  ref={inputRef}
                  id="modal-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleInputKeyDown}
                  aria-activedescendant={
                    activeIndex >= 0 ? `search-result-item-${activeIndex}` : undefined
                  }
                  placeholder="Search vehicles, articles, specs, classics..."
                  className="flex-1 bg-transparent text-xl md:text-2xl font-heading font-bold outline-none text-text-light placeholder:text-text-muted/50"
                />
                {searchQuery.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setActiveIndex(-1);
                      inputRef.current?.focus();
                    }}
                    className="p-1 text-text-muted hover:text-text-light mr-2 cursor-pointer"
                    aria-label="Clear search query"
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                )}
                {isTyping && (
                  <div
                    className="w-5 h-5 rounded-full border-2 border-border-custom border-t-accent animate-spin ml-2 flex-shrink-0"
                    aria-hidden="true"
                  />
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-text-muted">
                <span>Press Enter to view all results in Universal Hub or Esc to close</span>
                <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium">
                  <kbd className="px-1.5 py-0.5 rounded bg-surface border border-border-custom text-text-light font-mono text-[10px]">
                    ↑↓
                  </kbd>
                  <span>Navigate</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-surface border border-border-custom text-text-light font-mono text-[10px]">
                    ↵
                  </kbd>
                  <span>Select</span>
                </span>
              </div>
            </form>

            {/* Zero-Query Discovery Dashboard */}
            {!hasQuery ? (
              <div className="mt-6 space-y-6">
                {/* Quick Actions */}
                <section aria-label="Quick Actions">
                  <h3 className="text-[11px] font-extrabold uppercase tracking-widest text-text-muted mb-3">
                    Quick Actions
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleLaunchMatchmaker}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-surface/90 border border-border-custom hover:border-accent hover:bg-surface transition-all text-left group touch-press cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-accent/15 border border-accent/30 flex items-center justify-center text-base flex-shrink-0">
                          🎯
                        </span>
                        <div className="min-w-0">
                          <div className="font-heading font-bold text-sm text-text-light group-hover:text-accent transition-colors truncate">
                            Launch Car Matchmaker
                          </div>
                          <div className="text-[11px] text-text-muted truncate">
                            30-sec quiz across 96 dossiers
                          </div>
                        </div>
                      </div>
                      <span className="text-text-muted group-hover:text-accent group-hover:translate-x-0.5 transition-all text-xs flex-shrink-0">
                        →
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={handleRandomShowdown}
                      className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-surface/90 border border-border-custom hover:border-accent hover:bg-surface transition-all text-left group touch-press cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-accent-cyan/15 border border-accent-cyan/30 flex items-center justify-center text-base flex-shrink-0">
                          ⚔️
                        </span>
                        <div className="min-w-0">
                          <div className="font-heading font-bold text-sm text-text-light group-hover:text-accent transition-colors truncate">
                            Random Supercar Showdown
                          </div>
                          <div className="text-[11px] text-text-muted truncate">
                            Instant 600+ HP head-to-head
                          </div>
                        </div>
                      </div>
                      <span className="text-text-muted group-hover:text-accent group-hover:translate-x-0.5 transition-all text-xs flex-shrink-0">
                        →
                      </span>
                    </button>
                  </div>

                  {/* Utility Toggles Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2.5">
                    <button
                      type="button"
                      onClick={toggleCurrency}
                      aria-label={`Switch currency (current: ${currency})`}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-surface/80 border border-border-custom hover:border-accent transition-colors text-xs font-semibold text-text-light touch-press cursor-pointer"
                    >
                      <span>Switch Currency (€/$)</span>
                      <span className="px-2 py-0.5 rounded-md bg-background border border-border-custom text-[10px] font-extrabold text-accent uppercase">
                        {currency === "EUR" ? "EUR €" : "USD $"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={toggleUnits}
                      aria-label={`Switch units (current: ${units})`}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-surface/80 border border-border-custom hover:border-accent transition-colors text-xs font-semibold text-text-light touch-press cursor-pointer"
                    >
                      <span>Switch Units (KM/MI)</span>
                      <span className="px-2 py-0.5 rounded-md bg-background border border-border-custom text-[10px] font-extrabold text-accent-cyan uppercase">
                        {units === "metric" ? "KM" : "MI"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={toggleTheme}
                      aria-label="Switch color theme"
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-surface/80 border border-border-custom hover:border-accent transition-colors text-xs font-semibold text-text-light touch-press cursor-pointer"
                    >
                      <span>Toggle Dark/Light Theme</span>
                      <span className="px-2 py-0.5 rounded-md bg-background border border-border-custom text-[10px] font-extrabold text-text-light uppercase">
                        {theme === "dark" ? "🌙 Dark" : "☀️ Light"}
                      </span>
                    </button>
                  </div>
                </section>

                {/* Recently Viewed Vehicles Strip */}
                {displayedRecent.length > 0 && (
                  <section aria-label="Recently Viewed Vehicles">
                    <h3 className="text-[11px] font-extrabold uppercase tracking-widest text-text-muted mb-3">
                      Recently Viewed Vehicles
                    </h3>
                    <div className="flex gap-3 overflow-x-auto pb-1 hide-scrollbar">
                      {displayedRecent.slice(0, 5).map((vehicle) => (
                        <Link
                          key={vehicle.id}
                          href={`/vehicles/${vehicle.slug}`}
                          onClick={onClose}
                          className="flex items-center gap-3 p-2.5 rounded-xl bg-surface/90 border border-border-custom hover:border-accent transition-colors min-w-[220px] max-w-[240px] flex-shrink-0 group touch-press"
                        >
                          <div
                            className="w-14 h-11 rounded-lg overflow-hidden flex-shrink-0 relative"
                            style={{
                              background: `linear-gradient(to right, ${vehicle.coverGradient.from}, ${vehicle.coverGradient.to})`,
                            }}
                          >
                            {vehicle.coverImage && (
                              <Image
                                src={vehicle.coverImage}
                                alt={`${vehicle.make} ${vehicle.model}`}
                                width={56}
                                height={44}
                                className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
                              />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-xs text-text-light group-hover:text-accent transition-colors truncate">
                              {vehicle.make} {vehicle.model}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-text-muted mt-0.5">
                              <span>{vehicle.specs.powerHp} HP</span>
                              {vehicle.priceUsd > 0 && (
                                <>
                                  <span>•</span>
                                  <Price
                                    eurAmount={vehicle.priceEur}
                                    usdAmount={vehicle.priceUsd}
                                    className="font-semibold text-text-light"
                                  />
                                </>
                              )}
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                {/* Trending Searches */}
                <section aria-label="Trending Searches">
                  <h3 className="text-[11px] font-extrabold uppercase tracking-widest text-text-muted mb-3">
                    Trending Searches
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {TRENDING_SEARCHES.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => handleTrendingClick(term)}
                        className="px-3.5 py-1.5 rounded-full bg-surface border border-border-custom hover:border-accent hover:text-accent text-xs font-semibold text-text-light transition-colors touch-press cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            ) : (
              <>
                {!isTyping || vehicleResults.length > 0 || articleResults.length > 0 ? (
                  <SearchResults
                    articles={articleResults}
                    vehicles={vehicleResults}
                    onClose={onClose}
                    query={searchQuery}
                    activeIndex={activeIndex}
                    inline
                  />
                ) : (
                  <div className="mt-3 bg-surface/90 border border-border-custom rounded-2xl p-6 text-center text-xs text-text-muted">
                    Scanning vehicle dossiers &amp; editorial archive...
                  </div>
                )}
              </>
            )}
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
