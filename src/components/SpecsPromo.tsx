"use client";

import { m, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { getAllVehicles, searchArticles, searchVehicles } from "@/lib/content";
import { Article, Vehicle } from "@/lib/types";
import SearchResults, { MAX_ARTICLE_RESULTS, MAX_VEHICLE_RESULTS } from "./ui/SearchResults";
import VehicleMatchmaker from "./VehicleMatchmaker";

type SpecsPromoMode = "search" | "matchmaker";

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

export default function SpecsPromo() {
  const [mode, setMode] = useState<SpecsPromoMode>("search");
  const [query, setQuery] = useState("");
  const [articleResults, setArticleResults] = useState<Article[]>([]);
  const [vehicleResults, setVehicleResults] = useState<Vehicle[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const router = useRouter();

  const openMatchmakerAndScroll = useCallback(() => {
    setMode("matchmaker");
    setArticleResults([]);
    setVehicleResults([]);
    setActiveIndex(-1);
    requestAnimationFrame(() => {
      const target = sectionRef.current ?? document.getElementById("specs");
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, []);

  // Listen for custom "open-car-matchmaker" event and cross-route handoff flag
  useEffect(() => {
    const handleOpenMatchmaker = () => {
      openMatchmakerAndScroll();
    };

    window.addEventListener("open-car-matchmaker", handleOpenMatchmaker);

    try {
      if (sessionStorage.getItem("autovaly_open_matchmaker") === "1") {
        sessionStorage.removeItem("autovaly_open_matchmaker");
        openMatchmakerAndScroll();
      }
    } catch {
      // ignore sessionStorage error
    }

    return () => {
      window.removeEventListener("open-car-matchmaker", handleOpenMatchmaker);
    };
  }, [openMatchmakerAndScroll]);

  useEffect(() => {
    setActiveIndex(-1);
    if (query.trim().length > 1) {
      setIsTyping(true);
      if (searchTimeout.current) clearTimeout(searchTimeout.current);

      searchTimeout.current = setTimeout(() => {
        setArticleResults(searchArticles(query));
        setVehicleResults(matchVehiclesSmart(query));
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
  }, [query]);

  // Click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setArticleResults([]);
        setVehicleResults([]);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const navigableHrefs = useMemo(() => {
    const vHrefs = vehicleResults.slice(0, MAX_VEHICLE_RESULTS).map((v) => `/vehicles/${v.slug}`);
    const aHrefs = articleResults.slice(0, MAX_ARTICLE_RESULTS).map((a) => `/articles/${a.slug}`);
    return [...vHrefs, ...aHrefs];
  }, [vehicleResults, articleResults]);

  const clearSearch = useCallback(() => {
    setQuery("");
    setArticleResults([]);
    setVehicleResults([]);
    setActiveIndex(-1);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeIndex >= 0 && activeIndex < navigableHrefs.length) {
      router.push(navigableHrefs[activeIndex]);
      clearSearch();
      return;
    }
    if (query.trim()) {
      router.push(`/search?q=${encodeURIComponent(query.trim())}`);
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (navigableHrefs.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev < navigableHrefs.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : prev === 0 ? -1 : navigableHrefs.length - 1));
    } else if (e.key === "Escape") {
      setArticleResults([]);
      setVehicleResults([]);
      setActiveIndex(-1);
    }
  };

  return (
    <section ref={sectionRef} className="py-16 md:py-20 bg-background relative" id="specs">
      <div className="container mx-auto px-4 md:px-6 relative z-10">
        <m.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="max-w-4xl mx-auto bg-surface border border-border-custom rounded-3xl p-6 md:p-10 lg:p-14 text-center relative shadow-2xl"
        >
          <div
            className="absolute inset-0 rounded-3xl overflow-hidden opacity-20 pointer-events-none"
            style={{
              backgroundImage: "radial-gradient(#6B7280 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          />

          <div className="relative z-10 flex flex-col items-center">
            <span className="inline-block px-3 py-1 bg-accent/10 border border-accent/25 text-accent text-[10px] font-bold uppercase tracking-widest rounded-md mb-4">
              Intelligence Database
            </span>

            {/* 2-Pill Mode Switcher */}
            <div
              role="tablist"
              aria-label="Vehicle discovery mode"
              className="inline-flex flex-wrap items-center justify-center gap-1.5 p-1.5 rounded-2xl bg-background/90 border border-border-custom shadow-inner mb-6"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "search"}
                onClick={() => setMode("search")}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-heading font-bold uppercase tracking-wider transition-all touch-press cursor-pointer flex items-center gap-1.5 ${
                  mode === "search"
                    ? "bg-accent text-white shadow-md shadow-accent/25"
                    : "text-text-muted hover:text-text-light"
                }`}
              >
                <span aria-hidden="true">🔍</span>
                <span>Instant Spec Search</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "matchmaker"}
                onClick={() => setMode("matchmaker")}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-heading font-bold uppercase tracking-wider transition-all touch-press cursor-pointer flex items-center gap-1.5 ${
                  mode === "matchmaker"
                    ? "bg-accent text-white shadow-md shadow-accent/25"
                    : "text-text-muted hover:text-text-light"
                }`}
              >
                <span aria-hidden="true">🎯</span>
                <span>30-Sec Car Matchmaker</span>
              </button>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {mode === "search" ? (
                <m.div
                  key="search-mode"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="w-full flex flex-col items-center"
                >
                  <h2 className="font-heading text-3xl sm:text-4xl md:text-5xl font-extrabold leading-tight mb-4 text-text-light">
                    Compare Any Car. Instantly.
                  </h2>
                  <p className="text-text-muted text-sm sm:text-base max-w-2xl mx-auto mb-8">
                    Search verified telemetry, fast-charging curves, 0-100 times, and technical
                    dimensions across our full vehicle database.
                  </p>

                  <div ref={containerRef} className="w-full max-w-2xl relative">
                    <form
                      onSubmit={handleSearch}
                      className="bg-background border-2 border-border-custom focus-within:border-accent rounded-2xl flex flex-col sm:flex-row gap-2 p-2 transition-all shadow-xl relative z-20"
                    >
                      <label htmlFor="specs-search-input" className="sr-only">
                        Search make, model, electric range, or horsepower
                      </label>
                      <input
                        id="specs-search-input"
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={handleInputKeyDown}
                        aria-activedescendant={
                          activeIndex >= 0 ? `search-result-item-${activeIndex}` : undefined
                        }
                        placeholder="Search make, model, electric range, horsepower..."
                        className="flex-1 bg-transparent border-none outline-none px-4 py-3 text-text-light placeholder:text-text-muted/60 text-sm sm:text-base"
                      />
                      {isTyping && (
                        <div
                          className="absolute right-[130px] top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 border-border-custom border-t-accent animate-spin"
                          aria-hidden="true"
                        />
                      )}
                      <button
                        type="submit"
                        className="bg-accent hover:bg-accent/90 text-white font-heading font-bold uppercase tracking-wider text-xs px-8 py-3.5 rounded-xl shadow-lg shadow-accent/25 transition-all touch-press active:scale-95 cursor-pointer"
                      >
                        Search Specs
                      </button>
                    </form>

                    <AnimatePresence>
                      {(articleResults.length > 0 || vehicleResults.length > 0) &&
                        query.length > 1 && (
                          <m.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="absolute top-full left-0 right-0 z-50 text-left"
                          >
                            <SearchResults
                              articles={articleResults}
                              vehicles={vehicleResults}
                              onClose={clearSearch}
                              query={query}
                              activeIndex={activeIndex}
                            />
                          </m.div>
                        )}
                    </AnimatePresence>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3 mt-6 text-xs font-semibold text-text-muted uppercase tracking-wider relative z-10">
                    <span className="text-text-muted/70">Popular:</span>
                    {["Model Y", "Taycan", "BMW M3", "GT500", "Ioniq 5 N"].map((term) => (
                      <Link
                        key={term}
                        href={`/search?q=${encodeURIComponent(term)}`}
                        className="px-2.5 py-1 rounded-md bg-background/80 border border-border-custom hover:border-accent hover:text-accent transition-colors touch-press text-[11px]"
                      >
                        {term}
                      </Link>
                    ))}
                  </div>
                </m.div>
              ) : (
                <m.div
                  key="matchmaker-mode"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="w-full"
                >
                  <VehicleMatchmaker />
                </m.div>
              )}
            </AnimatePresence>
          </div>
        </m.div>
      </div>
    </section>
  );
}
