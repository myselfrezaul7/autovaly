"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { Article, Vehicle } from "@/lib/types";
import Price from "./Price";
import { getCategoryTagColor, formatDate } from "@/lib/content";

export const MAX_VEHICLE_RESULTS = 3;
export const MAX_ARTICLE_RESULTS = 3;

interface SearchResultsProps {
  articles: Article[];
  vehicles: Vehicle[];
  onClose: () => void;
  query: string;
  activeIndex?: number;
  inline?: boolean;
}

export default function SearchResults({
  articles,
  vehicles,
  onClose,
  query,
  activeIndex = -1,
  inline = false,
}: SearchResultsProps) {
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  const displayedVehicles = vehicles.slice(0, MAX_VEHICLE_RESULTS);
  const displayedArticles = articles.slice(0, MAX_ARTICLE_RESULTS);

  useEffect(() => {
    if (activeIndex >= 0 && itemRefs.current[activeIndex]) {
      itemRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex]);

  const containerPositionClass = inline
    ? "relative mt-3"
    : "absolute top-full left-0 right-0 mt-2 z-50";

  if (articles.length === 0 && vehicles.length === 0) {
    return (
      <div
        className={`${containerPositionClass} bg-surface border border-border-custom rounded-2xl shadow-2xl overflow-hidden p-8 text-center text-text-muted`}
      >
        No results found for &quot;<span className="text-text-light font-bold">{query}</span>&quot;.
        Try a different brand, model, or category.
      </div>
    );
  }

  return (
    <div
      role="listbox"
      aria-label="Search suggestions"
      className={`${containerPositionClass} bg-surface/95 backdrop-blur-2xl border border-border-custom rounded-2xl shadow-2xl overflow-hidden max-h-[60vh] overflow-y-auto hide-scrollbar flex flex-col ring-1 ring-black/10`}
    >
      {/* Vehicle Matches */}
      {displayedVehicles.length > 0 && (
        <div className="p-4 border-b border-border-custom">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[11px] font-extrabold uppercase tracking-widest text-text-muted flex items-center gap-1.5">
              <span>🚗</span> Vehicles ({vehicles.length})
            </h3>
          </div>
          <div className="flex flex-col gap-2">
            {displayedVehicles.map((vehicle, idx) => {
              const itemIndex = idx;
              const isActive = activeIndex === itemIndex;
              return (
                <Link
                  key={vehicle.id}
                  ref={(el) => {
                    itemRefs.current[itemIndex] = el;
                  }}
                  id={`search-result-item-${itemIndex}`}
                  role="option"
                  aria-selected={isActive}
                  data-active={isActive ? "true" : undefined}
                  href={`/vehicles/${vehicle.slug}`}
                  onClick={onClose}
                  className={`flex items-center gap-3.5 p-2 rounded-xl border transition-all group touch-press ${
                    isActive
                      ? "bg-accent/15 border-accent/60 ring-1 ring-accent/30"
                      : "border-transparent hover:bg-background/80"
                  }`}
                >
                  <div
                    className="w-16 h-12 rounded-lg bg-border-custom overflow-hidden flex-shrink-0 relative"
                    style={{
                      background: `linear-gradient(to right, ${vehicle.coverGradient.from}, ${vehicle.coverGradient.to})`,
                    }}
                  >
                    {vehicle.coverImage && (
                      <Image
                        src={vehicle.coverImage}
                        alt={vehicle.model}
                        width={64}
                        height={48}
                        className={`w-full h-full object-cover transition-opacity ${
                          isActive ? "opacity-100" : "opacity-85 group-hover:opacity-100"
                        }`}
                      />
                    )}
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <h4
                      className={`font-bold text-sm truncate transition-colors ${
                        isActive ? "text-accent" : "text-text-light group-hover:text-accent"
                      }`}
                    >
                      {vehicle.make} {vehicle.model}
                    </h4>
                    <div className="flex items-center gap-2 text-xs text-text-muted mt-0.5">
                      <span className="bg-border-custom px-1.5 py-0.2 rounded text-[9px] uppercase font-bold text-text-light">
                        {vehicle.fuelType}
                      </span>
                      {vehicle.priceUsd > 0 ? (
                        <Price
                          eurAmount={vehicle.priceEur}
                          usdAmount={vehicle.priceUsd}
                          className="font-bold text-xs"
                        />
                      ) : (
                        <span className="font-bold text-xs text-text-muted">Concept</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {isActive && (
                      <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-accent/20 text-accent text-[10px] font-bold">
                        ↵
                      </span>
                    )}
                    <span
                      className={`transition-all text-xs ${
                        isActive
                          ? "text-accent translate-x-0.5"
                          : "text-text-muted group-hover:text-accent group-hover:translate-x-1"
                      }`}
                    >
                      →
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Article Matches */}
      {displayedArticles.length > 0 && (
        <div className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[11px] font-extrabold uppercase tracking-widest text-text-muted flex items-center gap-1.5">
              <span>📰</span> Articles ({articles.length})
            </h3>
          </div>
          <div className="flex flex-col gap-2.5">
            {displayedArticles.map((article, idx) => {
              const itemIndex = displayedVehicles.length + idx;
              const isActive = activeIndex === itemIndex;
              return (
                <Link
                  key={article.id}
                  ref={(el) => {
                    itemRefs.current[itemIndex] = el;
                  }}
                  id={`search-result-item-${itemIndex}`}
                  role="option"
                  aria-selected={isActive}
                  data-active={isActive ? "true" : undefined}
                  href={`/articles/${article.slug}`}
                  onClick={onClose}
                  className={`flex items-center gap-3.5 p-2 rounded-xl border transition-all group touch-press ${
                    isActive
                      ? "bg-accent/15 border-accent/60 ring-1 ring-accent/30"
                      : "border-transparent hover:bg-background/80"
                  }`}
                >
                  <div
                    className="w-16 h-12 rounded-lg bg-border-custom overflow-hidden flex-shrink-0 relative"
                    style={{
                      background: `linear-gradient(to right, ${article.coverGradient.from}, ${article.coverGradient.to})`,
                    }}
                  >
                    {article.coverImage && (
                      <Image
                        src={article.coverImage}
                        alt={article.title}
                        width={64}
                        height={48}
                        className={`w-full h-full object-cover transition-opacity ${
                          isActive ? "opacity-100" : "opacity-85 group-hover:opacity-100"
                        }`}
                      />
                    )}
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span
                        className={`text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded-sm text-white ${getCategoryTagColor(
                          article.category
                        )}`}
                      >
                        {article.category}
                      </span>
                      <span className="text-[10px] text-text-muted">
                        {formatDate(article.publishedAt)}
                      </span>
                    </div>
                    <h4
                      className={`font-bold text-xs transition-colors line-clamp-1 ${
                        isActive ? "text-accent" : "text-text-light group-hover:text-accent"
                      }`}
                    >
                      {article.title}
                    </h4>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    {isActive && (
                      <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-accent/20 text-accent text-[10px] font-bold">
                        ↵
                      </span>
                    )}
                    <span
                      className={`transition-all text-xs ${
                        isActive
                          ? "text-accent translate-x-0.5"
                          : "text-text-muted group-hover:text-accent group-hover:translate-x-1"
                      }`}
                    >
                      →
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Footer CTA */}
      <div className="bg-background/90 p-3 text-center border-t border-border-custom mt-auto sticky bottom-0">
        <Link
          href={`/search?q=${encodeURIComponent(query)}`}
          onClick={onClose}
          className="text-xs font-bold uppercase tracking-wider text-accent hover:underline flex items-center justify-center gap-1.5"
        >
          <span>View all {vehicles.length + articles.length} results in Search Hub</span>
          <span>→</span>
        </Link>
      </div>
    </div>
  );
}
