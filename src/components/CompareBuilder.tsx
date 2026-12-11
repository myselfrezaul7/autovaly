"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { Vehicle } from "@/lib/types";
import Price from "@/components/ui/Price";

interface PresetMatchup {
  label: string;
  slugA: string;
  slugB: string;
  tag: string;
}

const PRESET_SHOWDOWNS: PresetMatchup[] = [
  {
    label: "Porsche Taycan Turbo GT vs Xiaomi SU7 Ultra",
    slugA: "porsche-taycan-turbo-gt",
    slugB: "xiaomi-su7-ultra",
    tag: "1,000+ HP EV",
  },
  {
    label: "McLaren F1 vs Ferrari F40",
    slugA: "mclaren-f1",
    slugB: "ferrari-f40",
    tag: "Analog Legends",
  },
  {
    label: "Rivian R1S vs Lucid Gravity",
    slugA: "rivian-r1s-quad",
    slugB: "lucid-gravity",
    tag: "Flagship eSUV",
  },
  {
    label: "Tesla Model 3 vs BMW M3",
    slugA: "tesla-model-3-long-range",
    slugB: "bmw-m3-competition",
    tag: "EV vs ICE Benchmark",
  },
];

function filterVehicleList(vehicles: Vehicle[], query: string, pinnedSlug: string): Vehicle[] {
  const q = query.trim().toLowerCase();
  if (!q) return vehicles;
  return vehicles.filter((v) => {
    if (v.slug === pinnedSlug) return true;
    return (
      v.make.toLowerCase().includes(q) ||
      v.model.toLowerCase().includes(q) ||
      v.trim.toLowerCase().includes(q) ||
      v.fuelType.toLowerCase().includes(q) ||
      v.bodyStyle.toLowerCase().includes(q) ||
      String(v.year).includes(q)
    );
  });
}

export default function CompareBuilder({
  vehicles,
  initialCarA = "",
}: {
  vehicles: Vehicle[];
  initialCarA?: string;
}) {
  const searchParams = useSearchParams();
  const paramCarA = initialCarA || searchParams.get("a") || "";
  const [carA, setCarA] = useState(paramCarA);
  const [carB, setCarB] = useState("");
  const [searchA, setSearchA] = useState("");
  const [searchB, setSearchB] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  useEffect(() => {
    if (paramCarA) {
      setCarA(paramCarA);
    }
  }, [paramCarA]);

  const vehicleMap = useMemo(() => new Map(vehicles.map((v) => [v.slug, v])), [vehicles]);

  const availablePresets = useMemo(
    () => PRESET_SHOWDOWNS.filter((p) => vehicleMap.has(p.slugA) && vehicleMap.has(p.slugB)),
    [vehicleMap]
  );

  const filteredA = useMemo(() => filterVehicleList(vehicles, searchA, carA), [vehicles, searchA, carA]);
  const filteredB = useMemo(() => filterVehicleList(vehicles, searchB, carB), [vehicles, searchB, carB]);

  const selectedA = carA ? vehicleMap.get(carA) ?? null : null;
  const selectedB = carB ? vehicleMap.get(carB) ?? null : null;

  const winners = useMemo(() => {
    if (!selectedA || !selectedB || selectedA.slug === selectedB.slug) {
      return null;
    }

    const hpWinner =
      selectedA.specs.powerHp > selectedB.specs.powerHp
        ? "A"
        : selectedB.specs.powerHp > selectedA.specs.powerHp
          ? "B"
          : "TIE";

    const accelA = selectedA.specs.acceleration060 || 999;
    const accelB = selectedB.specs.acceleration060 || 999;
    const accelWinner = accelA < accelB ? "A" : accelB < accelA ? "B" : "TIE";

    const topSpeedWinner =
      selectedA.specs.topSpeedKmh > selectedB.specs.topSpeedKmh
        ? "A"
        : selectedB.specs.topSpeedKmh > selectedA.specs.topSpeedKmh
          ? "B"
          : "TIE";

    const valueWinner =
      selectedA.priceUsd > 0 && selectedB.priceUsd > 0
        ? selectedA.priceUsd < selectedB.priceUsd
          ? "A"
          : selectedB.priceUsd < selectedA.priceUsd
            ? "B"
            : "TIE"
        : "NONE";

    let scoreA = 0;
    let scoreB = 0;
    [hpWinner, accelWinner, topSpeedWinner].forEach((w) => {
      if (w === "A") scoreA += 1;
      if (w === "B") scoreB += 1;
    });

    return { hpWinner, accelWinner, topSpeedWinner, valueWinner, scoreA, scoreB };
  }, [selectedA, selectedB]);

  const handlePresetClick = (preset: PresetMatchup) => {
    setCarA(preset.slugA);
    setCarB(preset.slugB);
    setSearchA("");
    setSearchB("");
    setError("");
  };

  const handleCompare = () => {
    if (!carA || !carB) {
      setError("Please select two vehicles to compare.");
      return;
    }
    if (carA === carB) {
      setError("Please select two different vehicles.");
      return;
    }
    setError("");
    router.push(`/compare/custom?a=${carA}&b=${carB}`);
  };

  const renderPreviewCard = (vehicle: Vehicle | null, side: "A" | "B") => {
    if (!vehicle) {
      return (
        <div className="border border-dashed border-border-custom rounded-2xl p-6 flex flex-col items-center justify-center text-center min-h-[220px] bg-background/40">
          <span className="text-2xl mb-2" aria-hidden="true">
            {side === "A" ? "🏎️" : "⚔️"}
          </span>
          <div className="text-xs font-heading font-extrabold uppercase tracking-wider text-text-light mb-1">
            {side === "A" ? "Contender 1" : "Contender 2"}
          </div>
          <p className="text-xs text-text-muted max-w-[220px]">
            Choose a vehicle from the selector above or tap a preset showdown chip.
          </p>
        </div>
      );
    }

    const isSideA = side === "A";
    const isHpWinner = winners ? winners.hpWinner === side : false;
    const isAccelWinner = winners ? winners.accelWinner === side : false;
    const isTopSpeedWinner = winners ? winners.topSpeedWinner === side : false;
    const isValueWinner = winners ? winners.valueWinner === side : false;
    const edgeCount = [isHpWinner, isAccelWinner, isTopSpeedWinner].filter(Boolean).length;

    return (
      <div
        className={`rounded-2xl border overflow-hidden bg-background/80 flex flex-col transition-all ${
          edgeCount >= 2
            ? "border-[#D4AF37]/60 shadow-lg shadow-[#D4AF37]/10"
            : "border-border-custom"
        }`}
      >
        {/* Thumbnail Header */}
        <div
          className="h-32 w-full relative overflow-hidden"
          style={{
            background: `linear-gradient(135deg, ${vehicle.coverGradient.from}, ${vehicle.coverGradient.to})`,
          }}
        >
          {vehicle.coverImage && (
            <Image
              src={vehicle.coverImage}
              alt={`${vehicle.make} ${vehicle.model}`}
              fill
              sizes="(max-width: 768px) 100vw, 400px"
              className="object-cover opacity-85"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-transparent" />
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            <span className="px-2 py-0.5 rounded-full bg-black/80 text-[10px] font-bold uppercase text-white border border-white/10">
              {vehicle.fuelType}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-black/80 text-[10px] font-bold text-white/90 border border-white/10">
              {vehicle.year}
            </span>
          </div>

          <div className="absolute top-3 right-3 flex flex-wrap gap-1 justify-end">
            {winners && edgeCount >= 2 && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#D4AF37] text-black text-[10px] font-extrabold uppercase tracking-wider shadow">
                🏆 Telemetry Leader ({edgeCount}/3)
              </span>
            )}
            {isValueWinner && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#00D2D3] text-black text-[10px] font-extrabold uppercase tracking-wider shadow">
                💎 Better Value
              </span>
            )}
          </div>

          <div className="absolute bottom-2.5 left-3.5 right-3.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-accent block">
              {isSideA ? "Car 1" : "Car 2"} · {vehicle.make}
            </span>
            <h3 className="font-heading font-extrabold text-lg text-white leading-tight truncate drop-shadow">
              {vehicle.model}
            </h3>
          </div>
        </div>

        {/* Spec Cells */}
        <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
          <div className="grid grid-cols-3 gap-2">
            <div
              className={`rounded-xl p-2.5 border ${
                isHpWinner
                  ? "bg-[#D4AF37]/10 border-[#D4AF37]/50"
                  : "bg-surface/60 border-border-custom/60"
              }`}
            >
              <span className="text-[9px] font-bold uppercase text-text-muted block">Power</span>
              <span className="text-xs font-extrabold text-text-light tabular-nums block">
                {vehicle.specs.powerHp} hp
              </span>
              {isHpWinner && (
                <span className="text-[9px] font-extrabold text-[#D4AF37] block mt-0.5">
                  🏆 Winner
                </span>
              )}
            </div>

            <div
              className={`rounded-xl p-2.5 border ${
                isAccelWinner
                  ? "bg-[#00D2D3]/10 border-[#00D2D3]/50"
                  : "bg-surface/60 border-border-custom/60"
              }`}
            >
              <span className="text-[9px] font-bold uppercase text-text-muted block">0–100s</span>
              <span className="text-xs font-extrabold text-text-light tabular-nums block">
                {vehicle.specs.acceleration060}s
              </span>
              {isAccelWinner && (
                <span className="text-[9px] font-extrabold text-[#00D2D3] block mt-0.5">
                  ⚡ Fastest
                </span>
              )}
            </div>

            <div
              className={`rounded-xl p-2.5 border ${
                isTopSpeedWinner
                  ? "bg-accent/10 border-accent/50"
                  : "bg-surface/60 border-border-custom/60"
              }`}
            >
              <span className="text-[9px] font-bold uppercase text-text-muted block">Top Speed</span>
              <span className="text-xs font-extrabold text-text-light tabular-nums block">
                {vehicle.specs.topSpeedKmh} km/h
              </span>
              {isTopSpeedWinner && (
                <span className="text-[9px] font-extrabold text-accent block mt-0.5">
                  🏁 Highest
                </span>
              )}
            </div>
          </div>

          <div className="pt-2.5 border-t border-border-custom/60 flex items-center justify-between gap-2">
            <div>
              <span className="text-[9px] font-bold uppercase text-text-muted block">Base Price</span>
              <Price
                eurAmount={vehicle.priceEur}
                usdAmount={vehicle.priceUsd}
                className="text-sm font-extrabold text-text-light tabular-nums"
              />
            </div>
            <span className="text-[11px] text-text-muted truncate max-w-[160px]">{vehicle.trim}</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-5xl mx-auto mb-16 p-6 md:p-8 bg-surface border border-border-custom rounded-2xl shadow-card-shadow">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-bold font-heading text-text-light">Build Your Own Comparison</h2>
        <p className="text-xs text-text-muted mt-1">
          Pick a 1-tap preset showdown or filter any two cars to preview live telemetry before launching the full battle.
        </p>
      </div>

      {/* 1-Tap Preset Showdown Chips */}
      {availablePresets.length > 0 && (
        <div className="mb-6">
          <div className="text-[10px] font-extrabold uppercase tracking-widest text-text-muted mb-2.5 text-center">
            ⚔️ 1-Tap Preset Showdowns
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {availablePresets.map((preset) => {
              const isActive = carA === preset.slugA && carB === preset.slugB;
              return (
                <button
                  key={`${preset.slugA}-${preset.slugB}`}
                  type="button"
                  onClick={() => handlePresetClick(preset)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer touch-press ${
                    isActive
                      ? "bg-accent border-accent text-white shadow-lg shadow-accent/25"
                      : "bg-background border-border-custom text-text-light hover:border-accent/60 hover:bg-surface-hover"
                  }`}
                >
                  <span
                    className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded ${
                      isActive ? "bg-black/25 text-white" : "bg-[#00D2D3]/15 text-[#00D2D3]"
                    }`}
                  >
                    {preset.tag}
                  </span>
                  <span>{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-6 p-3 rounded-xl bg-accent/10 border border-accent/30 text-accent text-sm text-center font-medium"
        >
          {error}
        </div>
      )}

      {/* Dual Selector Row with Quick Search Filter Inputs */}
      <div className="flex flex-col md:flex-row items-stretch md:items-end gap-4">
        {/* Car 1 Selector Column */}
        <div className="w-full flex-1 space-y-2">
          <div className="relative">
            <input
              type="text"
              value={searchA}
              onChange={(e) => setSearchA(e.target.value)}
              placeholder="Quick filter Car 1 (make, model, EV, year...)"
              aria-label="Filter first vehicle options"
              className="w-full bg-background/80 border border-border-custom rounded-xl px-3.5 py-2 pr-16 text-xs text-text-light placeholder:text-text-muted outline-none focus:border-accent"
            />
            {searchA && (
              <button
                type="button"
                onClick={() => setSearchA("")}
                aria-label="Clear Car 1 search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-text-muted hover:text-accent cursor-pointer"
              >
                {filteredA.length} ✕
              </button>
            )}
          </div>

          <select
            value={carA}
            onChange={(e) => {
              setCarA(e.target.value);
              setError("");
            }}
            aria-label="Select first vehicle"
            className="w-full bg-background border border-border-custom rounded-xl px-4 py-3 text-text-light outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent/40 transition-all"
          >
            <option value="">Select Car 1</option>
            {filteredA.map((v) => (
              <option key={v.id} value={v.slug}>
                {v.year} {v.make} {v.model} ({v.specs.powerHp} hp)
              </option>
            ))}
          </select>
        </div>

        {/* Swap Button */}
        <button
          type="button"
          onClick={() => {
            const tempCar = carA;
            setCarA(carB);
            setCarB(tempCar);
            setError("");
          }}
          className="w-12 h-12 self-center flex-shrink-0 flex items-center justify-center bg-accent/10 text-accent rounded-full font-bold touch-press transition-transform hover:rotate-180 duration-500 cursor-pointer focus-visible:ring-2 focus-visible:ring-accent/40"
          aria-label="Swap vehicles"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M16 3h5v5" />
            <path d="M4 21h5v-5" />
            <path d="M21 3l-7 7" />
            <path d="M3 21l7-7" />
          </svg>
        </button>

        {/* Car 2 Selector Column */}
        <div className="w-full flex-1 space-y-2">
          <div className="relative">
            <input
              type="text"
              value={searchB}
              onChange={(e) => setSearchB(e.target.value)}
              placeholder="Quick filter Car 2 (make, model, EV, year...)"
              aria-label="Filter second vehicle options"
              className="w-full bg-background/80 border border-border-custom rounded-xl px-3.5 py-2 pr-16 text-xs text-text-light placeholder:text-text-muted outline-none focus:border-accent"
            />
            {searchB && (
              <button
                type="button"
                onClick={() => setSearchB("")}
                aria-label="Clear Car 2 search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-text-muted hover:text-accent cursor-pointer"
              >
                {filteredB.length} ✕
              </button>
            )}
          </div>

          <select
            value={carB}
            onChange={(e) => {
              setCarB(e.target.value);
              setError("");
            }}
            aria-label="Select second vehicle"
            className="w-full bg-background border border-border-custom rounded-xl px-4 py-3 text-text-light outline-none focus:border-accent focus-visible:ring-2 focus-visible:ring-accent/40 transition-all"
          >
            <option value="">Select Car 2</option>
            {filteredB.map((v) => (
              <option key={v.id} value={v.slug}>
                {v.year} {v.make} {v.model} ({v.specs.powerHp} hp)
              </option>
            ))}
          </select>
        </div>

        {/* Compare Action Button */}
        <button
          type="button"
          onClick={handleCompare}
          className="w-full md:w-auto px-8 py-3.5 bg-accent hover:bg-accent-dark text-white font-bold rounded-xl uppercase tracking-wider text-sm transition-colors touch-press cursor-pointer focus-visible:ring-2 focus-visible:ring-accent/40 shadow-lg shadow-accent/25 whitespace-nowrap"
        >
          Compare
        </button>
      </div>

      {/* Live Pre-Comparison Spec Preview Cards */}
      {(selectedA || selectedB) && (
        <div className="mt-6 pt-6 border-t border-border-custom">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-text-muted">
              Live Pre-Comparison Spec Preview
            </span>
            {winners && selectedA && selectedB && (
              <span className="text-xs font-bold text-[#00D2D3] bg-[#00D2D3]/10 border border-[#00D2D3]/30 px-3 py-1 rounded-full">
                {winners.scoreA > winners.scoreB
                  ? `${selectedA.make} ${selectedA.model} leads ${winners.scoreA}–${winners.scoreB} on key telemetry`
                  : winners.scoreB > winners.scoreA
                    ? `${selectedB.make} ${selectedB.model} leads ${winners.scoreB}–${winners.scoreA} on key telemetry`
                    : `Dead heat (${winners.scoreA}–${winners.scoreB}) on key telemetry`}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {renderPreviewCard(selectedA, "A")}
            {renderPreviewCard(selectedB, "B")}
          </div>
        </div>
      )}
    </div>
  );
}
