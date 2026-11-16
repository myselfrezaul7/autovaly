"use client";

import { useState, useMemo } from "react";
import Price from "@/components/ui/Price";
import Link from "next/link";
import Image from "next/image";
import { m, AnimatePresence } from "framer-motion";
import { Vehicle } from "@/lib/types";
import { useRecentlyViewed } from "@/lib/useRecentlyViewed";
import { useGarage } from "@/lib/useGarage";
import ScrollReveal from "./ui/ScrollReveal";

type EraFilter = "all" | "modern" | "classic";

const INITIAL_COUNT = 24;

export default function VehicleCatalog({ initialVehicles }: { initialVehicles: Vehicle[] }) {
  const [searchKeyword, setSearchKeyword] = useState("");
  const [fuelTypes, setFuelTypes] = useState<string[]>([]);
  const [bodyStyles, setBodyStyles] = useState<string[]>([]);
  const [drivetrains, setDrivetrains] = useState<string[]>([]);
  const [era, setEra] = useState<EraFilter>("all");
  const [sortBy, setSortBy] = useState<string>("Newest First");
  const [visibleCount, setVisibleCount] = useState(INITIAL_COUNT);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [stagedCompare, setStagedCompare] = useState<Vehicle[]>([]);

  const { recentlyViewed } = useRecentlyViewed();
  const { garage, addToGarage, removeFromGarage } = useGarage();

  const toggleFuelType = (type: string) => {
    setVisibleCount(INITIAL_COUNT);
    setFuelTypes((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]));
  };

  const toggleBodyStyle = (type: string) => {
    setVisibleCount(INITIAL_COUNT);
    setBodyStyles((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]));
  };

  const toggleDrivetrain = (type: string) => {
    setVisibleCount(INITIAL_COUNT);
    setDrivetrains((prev) => (prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]));
  };

  const clearFilters = () => {
    setFuelTypes([]);
    setBodyStyles([]);
    setDrivetrains([]);
    setEra("all");
    setSearchKeyword("");
    setVisibleCount(INITIAL_COUNT);
  };

  const isSavedInGarage = (id: string) => garage.some((v) => v.id === id);

  const toggleGarageItem = (e: React.MouseEvent, vehicle: Vehicle) => {
    e.preventDefault();
    e.stopPropagation();
    if (isSavedInGarage(vehicle.id)) {
      removeFromGarage(vehicle.id);
    } else {
      addToGarage(vehicle);
    }
  };

  const isStagedForCompare = (id: string) => stagedCompare.some((v) => v.id === id);

  const toggleCompareStage = (e: React.MouseEvent, vehicle: Vehicle) => {
    e.preventDefault();
    e.stopPropagation();
    setStagedCompare((prev) => {
      if (prev.some((v) => v.id === vehicle.id)) {
        return prev.filter((v) => v.id !== vehicle.id);
      }
      if (prev.length >= 2) {
        return [prev[1], vehicle];
      }
      return [...prev, vehicle];
    });
  };

  const filteredVehicles = useMemo(() => {
    let result = initialVehicles;

    // Search keyword
    if (searchKeyword.trim()) {
      const q = searchKeyword.toLowerCase();
      result = result.filter(
        (v) =>
          v.make.toLowerCase().includes(q) ||
          v.model.toLowerCase().includes(q) ||
          v.trim.toLowerCase().includes(q) ||
          v.fuelType.toLowerCase().includes(q) ||
          v.bodyStyle.toLowerCase().includes(q) ||
          v.specs.drivetrain.toLowerCase().includes(q) ||
          String(v.year).includes(q)
      );
    }

    // Era
    if (era === "modern") {
      result = result.filter((v) => v.year >= 2024);
    } else if (era === "classic") {
      result = result.filter((v) => v.year < 2015);
    }

    // Fuel Type
    if (fuelTypes.length > 0) {
      result = result.filter((v) => fuelTypes.includes(v.fuelType));
    }

    // Body Style
    if (bodyStyles.length > 0) {
      result = result.filter((v) => bodyStyles.includes(v.bodyStyle));
    }

    // Drivetrain
    if (drivetrains.length > 0) {
      result = result.filter((v) => drivetrains.includes(v.specs.drivetrain));
    }

    // Sort
    result = [...result].sort((a, b) => {
      if (sortBy === "Price: Low to High") return a.priceUsd - b.priceUsd;
      if (sortBy === "Price: High to Low") return b.priceUsd - a.priceUsd;
      if (sortBy === "Horsepower: High to Low") return b.specs.powerHp - a.specs.powerHp;
      if (sortBy === "0-100 km/h: Fastest") {
        return (a.specs.acceleration060 || 999) - (b.specs.acceleration060 || 999);
      }
      if (sortBy === "Top Speed: Highest") return b.specs.topSpeedKmh - a.specs.topSpeedKmh;
      if (sortBy === "Alphabetical") return a.make.localeCompare(b.make) || a.model.localeCompare(b.model);
      if (sortBy === "Newest First") return b.year - a.year;
      return 0;
    });

    return result;
  }, [initialVehicles, searchKeyword, era, fuelTypes, bodyStyles, drivetrains, sortBy]);

  const activeFilterCount =
    fuelTypes.length +
    bodyStyles.length +
    drivetrains.length +
    (era !== "all" ? 1 : 0) +
    (searchKeyword.trim() ? 1 : 0);

  const isAllQuickActive =
    fuelTypes.length === 0 &&
    bodyStyles.length === 0 &&
    drivetrains.length === 0 &&
    era === "all" &&
    !searchKeyword.trim();

  const quickPills = [
    {
      label: "All",
      active: isAllQuickActive,
      onClick: clearFilters,
    },
    {
      label: "Electric (BEV)",
      active: fuelTypes.includes("BEV"),
      onClick: () => toggleFuelType("BEV"),
    },
    {
      label: "Classics",
      active: era === "classic",
      onClick: () => {
        setVisibleCount(INITIAL_COUNT);
        setEra((prev) => (prev === "classic" ? "all" : "classic"));
      },
    },
    {
      label: "SUV",
      active: bodyStyles.includes("SUV"),
      onClick: () => toggleBodyStyle("SUV"),
    },
    {
      label: "Sedan",
      active: bodyStyles.includes("Sedan"),
      onClick: () => toggleBodyStyle("Sedan"),
    },
    {
      label: "Coupe",
      active: bodyStyles.includes("Coupe"),
      onClick: () => toggleBodyStyle("Coupe"),
    },
  ];

  const compareHref =
    stagedCompare.length === 2
      ? `/compare/custom?a=${stagedCompare[0].slug}&b=${stagedCompare[1].slug}`
      : stagedCompare.length === 1
        ? `/compare?a=${stagedCompare[0].slug}`
        : "/compare";

  return (
    <div className="flex flex-col lg:flex-row gap-6 lg:gap-8">
      {/* Mobile Compact Filter & Quick-Pill Bar (<lg) */}
      <div className="lg:hidden flex flex-col gap-3">
        <div className="flex items-center gap-2.5 overflow-x-auto hide-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            aria-expanded={mobileFiltersOpen}
            className={`flex-shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-extrabold uppercase tracking-wider transition-all cursor-pointer touch-press ${
              mobileFiltersOpen || activeFilterCount > 0
                ? "bg-accent border-accent text-white shadow-lg shadow-accent/25"
                : "bg-surface border-border-custom text-text-light hover:border-accent"
            }`}
          >
            <span aria-hidden="true">🎛️</span>
            <span>Filters ({activeFilterCount})</span>
          </button>

          {quickPills.map((pill) => (
            <button
              key={pill.label}
              type="button"
              onClick={pill.onClick}
              className={`flex-shrink-0 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer whitespace-nowrap touch-press ${
                pill.active
                  ? "bg-accent/15 border-accent text-accent"
                  : "bg-surface border-border-custom text-text-muted hover:text-text-light hover:border-accent/50"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sidebar Filters (Collapsible on <lg, Always visible on lg+) */}
      <aside className={`${mobileFiltersOpen ? "block" : "hidden"} lg:block w-full lg:w-72 flex-shrink-0`}>
        <div className="bg-surface border border-border-custom rounded-3xl p-6 lg:sticky lg:top-24 z-30 shadow-xl">
          <div className="flex items-center justify-between mb-6 border-b border-border-custom pb-4">
            <h3 className="font-heading font-extrabold uppercase tracking-wider text-sm text-text-light">
              Catalog Filters
            </h3>
            <div className="flex items-center gap-2">
              {activeFilterCount > 0 && (
                <span className="bg-accent text-white text-[10px] font-extrabold px-2.5 py-0.5 rounded-full">
                  {activeFilterCount} Active
                </span>
              )}
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="lg:hidden text-xs font-bold text-text-muted hover:text-text-light px-2 py-1 rounded-lg border border-border-custom cursor-pointer"
                aria-label="Close filters"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Quick Keyword Search */}
          <div className="mb-6">
            <label htmlFor="catalog-search-models" className="block text-xs font-bold uppercase text-text-muted mb-2">
              Search Models
            </label>
            <input
              id="catalog-search-models"
              type="text"
              value={searchKeyword}
              onChange={(e) => {
                setSearchKeyword(e.target.value);
                setVisibleCount(INITIAL_COUNT);
              }}
              placeholder="e.g. Taycan, Tesla, M3..."
              className="w-full bg-background border border-border-custom rounded-xl px-3 py-2 text-xs text-text-light placeholder:text-text-muted outline-none focus:border-accent"
            />
          </div>

          {/* Era Filter */}
          <div className="mb-6">
            <h4 className="font-bold text-xs uppercase tracking-wider text-text-muted mb-3">Era</h4>
            <div className="grid grid-cols-1 gap-2">
              {(
                [
                  { id: "all", label: "All Eras" },
                  { id: "modern", label: "Modern (2024+)" },
                  { id: "classic", label: "Classic (<2015)" },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    setEra(option.id);
                    setVisibleCount(INITIAL_COUNT);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center justify-between ${
                    era === option.id
                      ? "bg-accent/15 border-accent text-accent"
                      : "bg-background/60 border-border-custom text-text-muted hover:text-text-light hover:border-accent/40"
                  }`}
                >
                  <span>{option.label}</span>
                  {era === option.id && <span className="w-2 h-2 rounded-full bg-accent" />}
                </button>
              ))}
            </div>
          </div>

          {/* Fuel Type Filters */}
          <div className="mb-6">
            <h4 className="font-bold text-xs uppercase tracking-wider text-text-muted mb-3">Powertrain</h4>
            <div className="flex flex-col gap-2.5">
              {["BEV", "PHEV", "Hybrid", "Gasoline"].map((type) => (
                <label key={type} className="flex items-center justify-between cursor-pointer group select-none">
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={fuelTypes.includes(type)}
                      onChange={() => toggleFuelType(type)}
                      className="w-4 h-4 rounded border-border-custom text-accent focus:ring-accent accent-accent cursor-pointer"
                    />
                    <span className="text-xs text-text-muted group-hover:text-text-light transition-colors font-medium">
                      {type === "BEV" ? "100% Electric (BEV)" : type}
                    </span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Body Style Filters */}
          <div className="mb-6">
            <h4 className="font-bold text-xs uppercase tracking-wider text-text-muted mb-3">Body Style</h4>
            <div className="flex flex-col gap-2.5">
              {["SUV", "Sedan", "Coupe", "Truck", "Hatchback", "Convertible"].map((type) => (
                <label key={type} className="flex items-center justify-between cursor-pointer group select-none">
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={bodyStyles.includes(type)}
                      onChange={() => toggleBodyStyle(type)}
                      className="w-4 h-4 rounded border-border-custom text-accent focus:ring-accent accent-accent cursor-pointer"
                    />
                    <span className="text-xs text-text-muted group-hover:text-text-light transition-colors font-medium">
                      {type}
                    </span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Drivetrain Filter */}
          <div className="mb-6">
            <h4 className="font-bold text-xs uppercase tracking-wider text-text-muted mb-3">Drivetrain</h4>
            <div className="grid grid-cols-3 gap-2">
              {["AWD", "RWD", "FWD"].map((drive) => {
                const active = drivetrains.includes(drive);
                return (
                  <button
                    key={drive}
                    type="button"
                    onClick={() => toggleDrivetrain(drive)}
                    aria-pressed={active}
                    className={`py-2 rounded-xl border text-xs font-extrabold transition-all cursor-pointer ${
                      active
                        ? "bg-accent border-accent text-white shadow-md shadow-accent/20"
                        : "bg-background border-border-custom text-text-muted hover:text-text-light hover:border-accent/50"
                    }`}
                  >
                    {drive}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="w-full py-2.5 bg-background hover:bg-surface-hover border border-border-custom rounded-xl text-xs font-bold uppercase tracking-wider transition-colors text-accent touch-press active:scale-95 cursor-pointer"
              >
                Reset All Filters
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="lg:hidden w-full py-2.5 bg-accent text-white rounded-xl text-xs font-extrabold uppercase tracking-wider shadow-lg shadow-accent/25 cursor-pointer"
            >
              Show {filteredVehicles.length} Vehicles
            </button>
          </div>
        </div>
      </aside>

      {/* Main Catalog Grid */}
      <main className="flex-1">
        {/* Top Control Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-border-custom">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-text-muted">
              Showing <span className="text-accent font-extrabold">{filteredVehicles.length}</span> of {initialVehicles.length} Vehicles
            </p>
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="catalog-sort-select" className="text-xs text-text-muted font-bold uppercase">
              Sort:
            </label>
            <select
              id="catalog-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-surface border border-border-custom rounded-xl px-3 py-1.5 text-xs font-bold outline-none focus:border-accent text-text-light cursor-pointer"
            >
              <option>Newest First</option>
              <option>Price: Low to High</option>
              <option>Price: High to Low</option>
              <option>Horsepower: High to Low</option>
              <option>0-100 km/h: Fastest</option>
              <option>Top Speed: Highest</option>
              <option>Alphabetical</option>
            </select>
          </div>
        </div>

        {/* Empty State */}
        {filteredVehicles.length === 0 ? (
          <div className="text-center py-20 bg-surface border border-border-custom rounded-3xl mb-12 p-8">
            <div className="text-4xl mb-3">🔍</div>
            <h3 className="text-xl font-bold font-heading mb-2 text-text-light">No vehicles match your criteria</h3>
            <p className="text-sm text-text-muted max-w-md mx-auto mb-6">
              Try adjusting your era, powertrain, drivetrain, body style, or clearing search keywords.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="px-6 py-2.5 bg-accent text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-lg shadow-accent/25 hover:bg-accent/90 cursor-pointer"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 mb-16">
            {filteredVehicles.slice(0, visibleCount).map((vehicle, idx) => {
              const saved = isSavedInGarage(vehicle.id);
              const staged = isStagedForCompare(vehicle.id);
              return (
                <ScrollReveal key={vehicle.id} delay={0.04 * Math.min(idx, 8)}>
                  <div
                    className={`contain-card flex flex-col bg-surface border rounded-2xl overflow-hidden hover:border-accent hover:shadow-2xl transition-all group h-full relative ${
                      staged ? "border-[#00D2D3] ring-1 ring-[#00D2D3]/40" : "border-border-custom"
                    }`}
                  >
                    <Link
                      href={`/vehicles/${vehicle.slug}`}
                      className="block h-48 w-full relative overflow-hidden"
                      style={{ background: `linear-gradient(135deg, ${vehicle.coverGradient.from}, ${vehicle.coverGradient.to})` }}
                    >
                      {vehicle.coverImage && (
                        <Image
                          src={vehicle.coverImage}
                          alt={vehicle.model}
                          fill
                          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                          className="object-cover opacity-85 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500"
                        />
                      )}
                      <div className="absolute top-4 left-4 flex flex-wrap gap-1.5 pr-24">
                        <span className="bg-black/80 backdrop-blur-md px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase text-white border border-white/10">
                          {vehicle.fuelType}
                        </span>
                        <span className="bg-black/75 backdrop-blur-md px-2 py-0.5 rounded-full text-[10px] font-bold text-white/90 border border-white/10">
                          {vehicle.year}
                        </span>
                        {vehicle.new2025 && (
                          <span className="bg-accent text-white px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase shadow-lg shadow-accent/40">
                            NEW
                          </span>
                        )}
                      </div>
                    </Link>

                    {/* Quick Compare Stage & Garage Bookmark Buttons */}
                    <div className="absolute top-3.5 right-3.5 z-20 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => toggleCompareStage(e, vehicle)}
                        aria-pressed={staged}
                        aria-label={staged ? `Remove ${vehicle.model} from quick compare` : `Stage ${vehicle.model} for comparison`}
                        title={staged ? "Staged for Compare" : "Quick Compare"}
                        className={`w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md border transition-all cursor-pointer text-sm ${
                          staged
                            ? "bg-[#00D2D3] border-[#00D2D3] text-black shadow-lg shadow-[#00D2D3]/30"
                            : "bg-black/60 border-white/10 text-white/85 hover:border-[#00D2D3] hover:text-[#00D2D3] hover:bg-black/90"
                        }`}
                      >
                        ⚔️
                      </button>

                      <button
                        type="button"
                        onClick={(e) => toggleGarageItem(e, vehicle)}
                        className={`w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md border transition-all cursor-pointer ${
                          saved
                            ? "bg-accent border-accent text-white shadow-lg"
                            : "bg-black/60 border-white/10 text-white/80 hover:text-accent hover:bg-black/90"
                        }`}
                        aria-label={saved ? "Remove from Garage" : "Save to Garage"}
                        title={saved ? "Saved in Garage" : "Save to Garage"}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                        </svg>
                      </button>
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-bold uppercase tracking-wider text-accent">{vehicle.make}</span>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted px-2 py-0.5 rounded bg-background border border-border-custom/60">
                            {vehicle.specs.drivetrain}
                          </span>
                        </div>
                        <h4 className="font-heading font-extrabold text-xl text-text-light mb-1 group-hover:text-accent transition-colors">
                          {vehicle.model}
                        </h4>
                        <div className="text-xs text-text-muted mb-4">{vehicle.trim}</div>

                        {/* Specs row */}
                        <div className="grid grid-cols-3 gap-2 text-xs bg-background/50 rounded-xl p-3 mb-4 border border-border-custom/50">
                          <div>
                            <span className="text-[10px] text-text-muted block font-bold uppercase">Power</span>
                            <span className="font-bold text-text-light tabular-nums">{vehicle.specs.powerHp} hp</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-text-muted block font-bold uppercase">0-100</span>
                            <span className="font-bold text-text-light tabular-nums">{vehicle.specs.acceleration060}s</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-text-muted block font-bold uppercase">Top Speed</span>
                            <span className="font-bold text-text-light tabular-nums">{vehicle.specs.topSpeedKmh} km/h</span>
                          </div>
                          {vehicle.evSpecs && (
                            <div className="col-span-3 pt-1.5 border-t border-border-custom/40 flex justify-between items-center">
                              <span className="text-[10px] text-text-muted font-bold uppercase">Range (WLTP)</span>
                              <span className="font-bold text-tag-ev tabular-nums">{vehicle.evSpecs.rangeKm} km</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-border-custom/50 flex items-center justify-between">
                        <div>
                          <span className="text-[10px] uppercase font-bold text-text-muted block">Base Price</span>
                          <Price eurAmount={vehicle.priceEur} usdAmount={vehicle.priceUsd} className="font-extrabold text-base text-text-light tabular-nums" />
                        </div>
                        <Link
                          href={`/vehicles/${vehicle.slug}`}
                          className="text-xs font-bold text-accent group-hover:translate-x-1 transition-transform inline-flex items-center gap-1"
                        >
                          Specs <span aria-hidden="true">→</span>
                        </Link>
                      </div>
                    </div>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        )}

        {/* Load More Pagination */}
        {filteredVehicles.length > visibleCount && (
          <div className="flex justify-center -mt-8 mb-16">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + 24)}
              className="px-8 py-3.5 bg-surface border border-border-custom hover:border-accent text-text-light font-heading font-bold uppercase tracking-wider text-xs rounded-xl shadow-lg transition-all touch-press cursor-pointer hover:bg-surface-hover"
            >
              Load More Vehicles ({filteredVehicles.length - visibleCount} remaining) ↓
            </button>
          </div>
        )}

        {/* Recently Viewed Strip */}
        {recentlyViewed.length > 0 && (
          <div className="border-t border-border-custom pt-10 mt-6">
            <h3 className="text-lg font-heading font-bold mb-6 flex items-center gap-2 text-text-light">
              <span className="w-4 h-1 bg-accent rounded-full inline-block" />
              Recently Viewed in Session
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {recentlyViewed.slice(0, 4).map((vehicle) => (
                <Link
                  key={`recent-${vehicle.id}`}
                  href={`/vehicles/${vehicle.slug}`}
                  className="flex flex-col bg-surface border border-border-custom rounded-2xl overflow-hidden hover:border-accent transition-all group shadow-md"
                >
                  <div
                    className="h-28 w-full bg-border-custom relative"
                    style={{ background: `linear-gradient(135deg, ${vehicle.coverGradient.from}, ${vehicle.coverGradient.to})` }}
                  >
                    {vehicle.coverImage && (
                      <Image
                        src={vehicle.coverImage}
                        alt={vehicle.model}
                        fill
                        sizes="(max-width: 768px) 50vw, 25vw"
                        className="object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                      />
                    )}
                  </div>
                  <div className="p-3">
                    <div className="text-[10px] text-accent font-bold uppercase tracking-wider">{vehicle.make}</div>
                    <h4 className="text-xs font-bold font-heading group-hover:text-accent transition-colors line-clamp-1 text-text-light">
                      {vehicle.model}
                    </h4>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Floating Quick-Compare Dock */}
      <AnimatePresence>
        {stagedCompare.length > 0 && (
          <m.aside
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ duration: 0.2 }}
            aria-label="Quick compare dock"
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-2xl bg-surface/95 backdrop-blur-xl border border-[#00D2D3]/50 rounded-2xl p-3 sm:p-4 shadow-2xl shadow-black/75 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              {stagedCompare.map((car) => (
                <div
                  key={car.id}
                  className="flex items-center gap-2 bg-background/90 border border-border-custom rounded-xl p-1.5 pr-2.5 flex-1 min-w-0"
                >
                  <div
                    className="w-11 h-8 rounded-lg relative overflow-hidden flex-shrink-0"
                    style={{ background: `linear-gradient(135deg, ${car.coverGradient.from}, ${car.coverGradient.to})` }}
                  >
                    {car.coverImage && (
                      <Image src={car.coverImage} alt={car.model} fill sizes="48px" className="object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-accent truncate">{car.make}</div>
                    <div className="text-xs font-bold text-text-light truncate">{car.model}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStagedCompare((prev) => prev.filter((v) => v.id !== car.id))}
                    aria-label={`Remove ${car.model} from compare`}
                    className="text-text-muted hover:text-accent text-xs font-bold px-1 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              ))}

              {stagedCompare.length === 1 && (
                <div className="hidden sm:flex items-center justify-center flex-1 border border-dashed border-border-custom rounded-xl py-2 px-3 text-[11px] text-text-muted font-medium">
                  Tap ⚔️ on a 2nd car
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 justify-end flex-shrink-0">
              <Link
                href={compareHref}
                className="flex-1 sm:flex-none text-center px-4 py-2.5 rounded-xl bg-accent hover:bg-accent-dark text-white font-heading font-extrabold uppercase tracking-wider text-xs shadow-lg shadow-accent/25 transition-colors whitespace-nowrap"
              >
                Compare Now →
              </Link>
              <button
                type="button"
                onClick={() => setStagedCompare([])}
                aria-label="Clear quick compare"
                title="Clear compare dock"
                className="px-3 py-2.5 rounded-xl bg-background border border-border-custom text-text-muted hover:text-accent text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
          </m.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
