"use client";

import { useState, useMemo } from "react";
import { m, AnimatePresence } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import { getAllVehicles } from "@/lib/content";
import { Vehicle } from "@/lib/types";
import { useUnits } from "@/lib/units-context";
import Price from "./ui/Price";

type BudgetBracket = "under-60k" | "60k-120k" | "120k-250k" | "250k-plus";
type PowertrainPref = "bev" | "hybrid" | "gasoline" | "any";
type DrivingMission = "track" | "daily" | "suv" | "classic";
type TopPriority = "acceleration" | "efficiency" | "top-speed" | "value";

interface QuizAnswers {
  budget?: BudgetBracket;
  powertrain?: PowertrainPref;
  mission?: DrivingMission;
  priority?: TopPriority;
}

interface QuizOption<T extends string> {
  value: T;
  label: string;
  subtitle: string;
  icon: string;
}

interface QuizStep<K extends keyof QuizAnswers> {
  key: K;
  stepLabel: string;
  title: string;
  subtitle: string;
  options: QuizOption<NonNullable<QuizAnswers[K]>>[];
}

const QUIZ_STEPS: [
  QuizStep<"budget">,
  QuizStep<"powertrain">,
  QuizStep<"mission">,
  QuizStep<"priority">,
] = [
  {
    key: "budget",
    stepLabel: "Budget",
    title: "What's your target budget bracket?",
    subtitle: "We calibrate matches across daily icons, flagships, and collector legends.",
    options: [
      {
        value: "under-60k",
        label: "Under $60k",
        subtitle: "Accessible performance, smart EVs & sharp value",
        icon: "💵",
      },
      {
        value: "60k-120k",
        label: "$60k–$120k",
        subtitle: "Executive EVs, M-cars, sports sedans & luxury SUVs",
        icon: "💳",
      },
      {
        value: "120k-250k",
        label: "$120k–$250k",
        subtitle: "Super-GTs, 800V flagships & track specials",
        icon: "💎",
      },
      {
        value: "250k-plus",
        label: "Flagship / Collector ($250k+)",
        subtitle: "Hypercars, bespoke V12s & investment classics",
        icon: "👑",
      },
    ],
  },
  {
    key: "powertrain",
    stepLabel: "Powertrain",
    title: "How should it be powered?",
    subtitle: "Choose zero-emission instant torque, hybrid versatility, or pure internal combustion.",
    options: [
      {
        value: "bev",
        label: "100% Electric (BEV)",
        subtitle: "Instant torque, 800V fast charging & silent pace",
        icon: "⚡",
      },
      {
        value: "hybrid",
        label: "Hybrid / PHEV",
        subtitle: "Electrified boost paired with long-haul combustion",
        icon: "🔋",
      },
      {
        value: "gasoline",
        label: "Pure Combustion (Gasoline)",
        subtitle: "High-revving exhaust theatre & mechanical purity",
        icon: "🔥",
      },
      {
        value: "any",
        label: "Open to Anything",
        subtitle: "Let pure telemetry and mission pick the winner",
        icon: "🧭",
      },
    ],
  },
  {
    key: "mission",
    stepLabel: "Mission",
    title: "What's your primary driving mission?",
    subtitle: "Tell us where this machine will spend its best kilometers.",
    options: [
      {
        value: "track",
        label: "Track & Supercar Thrills",
        subtitle: "Razor-sharp apex speed, aero grip & drama",
        icon: "🏁",
      },
      {
        value: "daily",
        label: "Daily & Grand Touring",
        subtitle: "Effortless refinement, highway poise & cabin tech",
        icon: "🛣️",
      },
      {
        value: "suv",
        label: "SUV & Family Adventure",
        subtitle: "Cargo volume, 5+ seating & all-weather capability",
        icon: "🏔️",
      },
      {
        value: "classic",
        label: "Timeless Classic Heritage",
        subtitle: "Analog legends from the golden eras of motoring",
        icon: "🏛️",
      },
    ],
  },
  {
    key: "priority",
    stepLabel: "Priority",
    title: "Pick your #1 non-negotiable priority.",
    subtitle: "Final weight to lock in your personalized Top 3 ranked dossiers.",
    options: [
      {
        value: "acceleration",
        label: "Blistering Acceleration",
        subtitle: "Sub-3s launches and relentless off-the-line G-force",
        icon: "🚀",
      },
      {
        value: "efficiency",
        label: "Long Range & Efficiency",
        subtitle: "Maximum range, rapid charging & low energy draw",
        icon: "🌿",
      },
      {
        value: "top-speed",
        label: "Top Speed & Prestige",
        subtitle: "Autobahn Vmax dominance & flagship pedigree",
        icon: "🏆",
      },
      {
        value: "value",
        label: "Best Value",
        subtitle: "Maximum horsepower, tech & capability per dollar",
        icon: "⚖️",
      },
    ],
  },
];

interface ScoredVehicle {
  vehicle: Vehicle;
  rawScore: number;
  matchPct: number;
  reason: string;
}

function scoreVehicle(
  vehicle: Vehicle,
  answers: Required<QuizAnswers>,
  formatSpeed: (kmh: number) => string,
  formatDistance: (km: number, milesOverride?: number) => string,
  accelLabel: string,
  isImperial: boolean
): ScoredVehicle {
  let budgetScore = 0;
  let powertrainScore = 0;
  let missionScore = 0;
  let priorityScore = 0;

  const p = vehicle.priceUsd;
  const isClassic = vehicle.year < 2010;
  const isRetailPriced = p > 0;

  // 1. Budget Bracket (max 30 pts)
  if (!isRetailPriced) {
    budgetScore = 4;
  } else {
    switch (answers.budget) {
      case "under-60k":
        if (p < 60000) budgetScore = 30;
        else if (p <= 78000) budgetScore = 18;
        else if (p <= 110000) budgetScore = 8;
        else budgetScore = 1;
        break;
      case "60k-120k":
        if (p >= 60000 && p <= 120000) budgetScore = 30;
        else if ((p >= 45000 && p < 60000) || (p > 120000 && p <= 155000)) budgetScore = 19;
        else if (p < 45000 || p <= 220000) budgetScore = 9;
        else budgetScore = 2;
        break;
      case "120k-250k":
        if (p > 120000 && p <= 250000) budgetScore = 30;
        else if ((p >= 90000 && p <= 120000) || (p > 250000 && p <= 360000)) budgetScore = 19;
        else if (p > 360000 && p <= 600000) budgetScore = 10;
        else budgetScore = 3;
        break;
      case "250k-plus":
        if (p > 250000) budgetScore = 30;
        else if (p >= 180000) budgetScore = 19;
        else if (p >= 120000) budgetScore = 10;
        else budgetScore = 2;
        break;
    }
  }

  // 2. Powertrain (max 28 pts)
  switch (answers.powertrain) {
    case "bev":
      if (vehicle.fuelType === "BEV") powertrainScore = 28;
      else if (vehicle.fuelType === "PHEV") powertrainScore = 10;
      else if (vehicle.fuelType === "Hybrid") powertrainScore = 5;
      else powertrainScore = 0;
      break;
    case "hybrid":
      if (vehicle.fuelType === "PHEV" || vehicle.fuelType === "Hybrid") powertrainScore = 28;
      else if (vehicle.fuelType === "BEV") powertrainScore = 13;
      else powertrainScore = 6;
      break;
    case "gasoline":
      if (vehicle.fuelType === "Gasoline" || vehicle.fuelType === "Diesel") powertrainScore = 28;
      else if (vehicle.fuelType === "Hybrid" || vehicle.fuelType === "PHEV") powertrainScore = 11;
      else powertrainScore = 0;
      break;
    case "any":
      powertrainScore = 24;
      break;
  }

  // 3. Driving Mission (max 24 pts)
  switch (answers.mission) {
    case "track": {
      let s = 0;
      if (vehicle.bodyStyle === "Coupe" || vehicle.bodyStyle === "Convertible") s += 8;
      else if (vehicle.bodyStyle === "Sedan" && vehicle.specs.powerHp >= 500) s += 5;
      else if (vehicle.bodyStyle === "Hatchback" && vehicle.specs.powerHp >= 300) s += 4;
      else if (vehicle.bodyStyle === "SUV" || vehicle.bodyStyle === "Truck") s -= 5;

      if (vehicle.segments.includes("Sports Cars")) s += 7;
      if (vehicle.specs.powerHp >= 600) s += 5;
      else if (vehicle.specs.powerHp >= 420) s += 3;
      if (vehicle.specs.acceleration060 > 0 && vehicle.specs.acceleration060 <= 3.1) s += 4;
      else if (vehicle.specs.acceleration060 > 0 && vehicle.specs.acceleration060 <= 4.0) s += 2;
      missionScore = Math.max(0, Math.min(24, s));
      break;
    }
    case "daily": {
      let s = 0;
      if (
        vehicle.bodyStyle === "Sedan" ||
        vehicle.bodyStyle === "Wagon" ||
        vehicle.bodyStyle === "Hatchback"
      ) {
        s += 10;
      } else if (vehicle.bodyStyle === "Coupe" && vehicle.specs.seatingCapacity >= 4) {
        s += 7;
      } else if (vehicle.bodyStyle === "SUV") {
        s += 5;
      } else if (vehicle.bodyStyle === "Convertible") {
        s += 4;
      }

      if (vehicle.year >= 2020) s += 6;
      else if (vehicle.year >= 2010) s += 3;
      if (vehicle.specs.seatingCapacity >= 4) s += 4;
      if (vehicle.specs.cargoLiters >= 350) s += 4;
      else if (vehicle.specs.cargoLiters >= 240) s += 2;
      missionScore = Math.max(0, Math.min(24, s));
      break;
    }
    case "suv": {
      let s = 0;
      if (vehicle.bodyStyle === "SUV" || vehicle.bodyStyle === "Truck") s += 14;
      else if (vehicle.bodyStyle === "Wagon") s += 9;
      else if (vehicle.bodyStyle === "Hatchback") s += 4;

      if (vehicle.specs.seatingCapacity >= 5) s += 4;
      if (vehicle.specs.cargoLiters >= 500) s += 4;
      else if (vehicle.specs.cargoLiters >= 360) s += 2;
      if (vehicle.specs.drivetrain === "AWD") s += 2;
      missionScore = Math.max(0, Math.min(24, s));
      break;
    }
    case "classic": {
      if (vehicle.year < 2005) {
        missionScore = vehicle.featured ? 24 : 22;
      } else if (vehicle.year < 2012) {
        missionScore = 17;
      } else {
        missionScore = 2;
      }
      break;
    }
  }

  // 4. Top Priority (max 18 pts)
  switch (answers.priority) {
    case "acceleration": {
      const a = vehicle.specs.acceleration060;
      if (a > 0 && a <= 2.3) priorityScore = 18;
      else if (a > 0 && a <= 2.9) priorityScore = 15;
      else if (a > 0 && a <= 3.5) priorityScore = 12;
      else if (a > 0 && a <= 4.3) priorityScore = 9;
      else if (a > 0 && a <= 5.2) priorityScore = 6;
      else priorityScore = 2;
      break;
    }
    case "efficiency": {
      if (vehicle.evSpecs?.rangeKm) {
        const r = vehicle.evSpecs.rangeKm;
        let s = r >= 650 ? 16 : r >= 550 ? 14 : r >= 450 ? 11 : r >= 350 ? 8 : 6;
        if (vehicle.evSpecs.chargingSpeedKw >= 250) s += 2;
        priorityScore = Math.min(18, s);
      } else if (vehicle.fuelType === "Hybrid" || vehicle.fuelType === "PHEV") {
        priorityScore = 13;
      } else if (vehicle.specs.weightKg < 1500 && vehicle.specs.powerHp < 400) {
        priorityScore = 8;
      } else {
        priorityScore = 4;
      }
      break;
    }
    case "top-speed": {
      const vmax = vehicle.specs.topSpeedKmh;
      let s = vmax >= 330 ? 13 : vmax >= 300 ? 11 : vmax >= 270 ? 8 : vmax >= 240 ? 5 : 2;
      if (vehicle.segments.includes("Luxury")) s += 3;
      if (vehicle.featured) s += 2;
      priorityScore = Math.min(18, s);
      break;
    }
    case "value": {
      if (!isRetailPriced) {
        priorityScore = 1;
      } else {
        const hpPer10k = vehicle.specs.powerHp / (p / 10000);
        let s = hpPer10k >= 85 ? 11 : hpPer10k >= 62 ? 9 : hpPer10k >= 42 ? 7 : hpPer10k >= 25 ? 4 : 2;
        if (vehicle.segments.includes("Budget Picks")) s += 4;
        if (p < 65000) s += 3;
        else if (p < 110000) s += 1;
        if (vehicle.evSpecs && vehicle.evSpecs.rangeKm >= 500 && p < 85000) s += 2;
        priorityScore = Math.min(18, s);
      }
      break;
    }
  }

  const rawScore = budgetScore + powertrainScore + missionScore + priorityScore;
  const matchPct = Math.round(Math.min(99, Math.max(75, 75 + (rawScore / 100) * 24)));

  // Build concise, factual "Why it matches you" bullet
  const accelVal = isImperial
    ? Number((vehicle.specs.acceleration060 * 0.96).toFixed(1))
    : vehicle.specs.acceleration060;
  const speedText = formatSpeed(vehicle.specs.topSpeedKmh);
  const rangeText = vehicle.evSpecs?.rangeKm
    ? formatDistance(vehicle.evSpecs.rangeKm, vehicle.evSpecs.rangeMiles)
    : null;

  let reason: string;
  if (answers.mission === "classic" && isClassic) {
    reason = `${vehicle.year} analog icon pairing ${vehicle.specs.powerHp} HP with ${speedText} Vmax heritage.`;
  } else if (answers.priority === "efficiency" && rangeText) {
    const chargeNote =
      vehicle.evSpecs && vehicle.evSpecs.chargingSpeedKw >= 250
        ? ` and ${vehicle.evSpecs.chargingSpeedKw} kW rapid charging`
        : "";
    reason = `${rangeText} range${chargeNote} in a refined ${vehicle.bodyStyle.toLowerCase()} package.`;
  } else if (answers.priority === "acceleration") {
    reason = `Launches ${accelLabel} in ${accelVal}s with ${vehicle.specs.powerHp.toLocaleString()} HP (${vehicle.specs.drivetrain}).`;
  } else if (answers.priority === "top-speed") {
    reason = `Commands ${speedText} top speed and ${vehicle.specs.powerHp.toLocaleString()} HP flagship pedigree.`;
  } else if (answers.mission === "suv") {
    reason = `${vehicle.specs.seatingCapacity}-seat ${vehicle.specs.drivetrain} ${vehicle.bodyStyle} with ${vehicle.specs.powerHp.toLocaleString()} HP${rangeText ? ` & ${rangeText} range` : ""}.`;
  } else if (answers.priority === "value") {
    reason = `Standout ${vehicle.specs.powerHp.toLocaleString()} HP & ${accelVal}s ${accelLabel} performance-per-dollar.`;
  } else {
    reason = `${vehicle.fuelType} ${vehicle.bodyStyle.toLowerCase()} blending ${vehicle.specs.powerHp.toLocaleString()} HP with ${accelVal}s ${accelLabel} pace.`;
  }

  return { vehicle, rawScore, matchPct, reason };
}

export default function VehicleMatchmaker() {
  const [stepIndex, setStepIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [answers, setAnswers] = useState<QuizAnswers>({});

  const { units, accelLabel, formatSpeed, formatDistance } = useUnits();
  const isImperial = units === "imperial";

  const isComplete =
    answers.budget !== undefined &&
    answers.powertrain !== undefined &&
    answers.mission !== undefined &&
    answers.priority !== undefined &&
    stepIndex >= QUIZ_STEPS.length;

  const allVehicles = useMemo(() => getAllVehicles(), []);

  const topMatches = useMemo<ScoredVehicle[]>(() => {
    if (!isComplete) return [];
    const completeAnswers = answers as Required<QuizAnswers>;
    return allVehicles
      .map((v) =>
        scoreVehicle(v, completeAnswers, formatSpeed, formatDistance, accelLabel, isImperial)
      )
      .sort((a, b) => {
        if (b.rawScore !== a.rawScore) return b.rawScore - a.rawScore;
        if (b.vehicle.featured !== a.vehicle.featured) return b.vehicle.featured ? 1 : -1;
        if (b.vehicle.specs.powerHp !== a.vehicle.specs.powerHp) {
          return b.vehicle.specs.powerHp - a.vehicle.specs.powerHp;
        }
        return a.vehicle.slug.localeCompare(b.vehicle.slug);
      })
      .slice(0, 3);
  }, [isComplete, answers, allVehicles, formatSpeed, formatDistance, accelLabel, isImperial]);

  const handleSelectOption = <K extends keyof QuizAnswers>(
    key: K,
    value: NonNullable<QuizAnswers[K]>
  ) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));
    setDirection(1);
    setStepIndex((prev) => prev + 1);
  };

  const handleBack = () => {
    if (stepIndex > 0) {
      setDirection(-1);
      setStepIndex((prev) => prev - 1);
    }
  };

  const handleJumpToStep = (targetIndex: number) => {
    setDirection(targetIndex < stepIndex ? -1 : 1);
    setStepIndex(targetIndex);
  };

  const handleReset = () => {
    setDirection(-1);
    setAnswers({});
    setStepIndex(0);
  };

  const progressRatio = isComplete
    ? 1
    : Math.max(0.25, (stepIndex + 1) / QUIZ_STEPS.length);

  const currentStep = !isComplete ? QUIZ_STEPS[stepIndex] : null;

  return (
    <div className="w-full max-w-3xl mx-auto text-left">
      {/* Header & Progress Bar */}
      <div className="mb-6">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-accent">
              Find My Perfect Car
            </span>
            <span className="text-[11px] text-text-muted font-semibold hidden sm:inline">
              • {allVehicles.length} Verified Vehicles
            </span>
          </div>
          <span className="text-xs font-bold text-text-muted">
            {isComplete ? "Top 3 Matches Ready" : `Step ${stepIndex + 1} of ${QUIZ_STEPS.length}`}
          </span>
        </div>

        {/* 120Hz GPU-accelerated progress bar (scaleX only) */}
        <div className="h-1.5 w-full bg-background rounded-full overflow-hidden border border-border-custom">
          <m.div
            initial={false}
            animate={{ scaleX: progressRatio }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: "left center" }}
            className="h-full w-full bg-gradient-to-r from-accent via-accent to-accent-cyan rounded-full"
          />
        </div>

        {/* Interactive Step Pills */}
        <div className="flex flex-wrap items-center gap-2 mt-3">
          {QUIZ_STEPS.map((step, idx) => {
            const selectedVal = answers[step.key];
            const selectedOption = step.options.find((o) => o.value === selectedVal);
            const isCurrent = !isComplete && idx === stepIndex;
            const canClick = idx <= stepIndex || selectedVal !== undefined;

            return (
              <button
                key={step.key}
                type="button"
                disabled={!canClick}
                onClick={() => canClick && handleJumpToStep(idx)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors border ${
                  isCurrent
                    ? "bg-accent/15 border-accent text-accent"
                    : selectedOption
                      ? "bg-background/90 border-border-custom text-text-light hover:border-accent/60 cursor-pointer"
                      : "bg-background/40 border-border-custom/60 text-text-muted/60 cursor-default"
                }`}
              >
                <span className="opacity-70">{idx + 1}.</span>
                <span className="truncate max-w-[140px]">
                  {selectedOption ? selectedOption.label : step.stepLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Animated Step Content / Results */}
      <AnimatePresence mode="wait" initial={false}>
        {currentStep ? (
          <m.div
            key={currentStep.key}
            initial={{ opacity: 0, x: direction * 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -24 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="mb-5 text-center sm:text-left">
              <h3 className="font-heading text-2xl sm:text-3xl font-extrabold text-text-light leading-tight">
                {currentStep.title}
              </h3>
              <p className="text-xs sm:text-sm text-text-muted mt-1">{currentStep.subtitle}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentStep.options.map((option) => {
                const isSelected = answers[currentStep.key] === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => handleSelectOption(currentStep.key, option.value)}
                    className={`group text-left p-4 rounded-2xl border-2 transition-all touch-press active:scale-[0.98] cursor-pointer flex items-start gap-3.5 ${
                      isSelected
                        ? "bg-accent/10 border-accent shadow-lg shadow-accent/10"
                        : "bg-background/85 border-border-custom hover:border-accent/70 hover:bg-background"
                    }`}
                  >
                    <span
                      className="w-10 h-10 rounded-xl bg-surface border border-border-custom flex items-center justify-center text-lg flex-shrink-0 group-hover:border-accent/40 transition-colors"
                      aria-hidden="true"
                    >
                      {option.icon}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-heading font-bold text-base sm:text-lg text-text-light group-hover:text-accent transition-colors leading-snug">
                          {option.label}
                        </span>
                        <span className="text-text-muted group-hover:text-accent group-hover:translate-x-0.5 transition-transform text-sm flex-shrink-0">
                          →
                        </span>
                      </div>
                      <p className="text-xs text-text-muted mt-0.5 leading-relaxed">
                        {option.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {stepIndex > 0 && (
              <div className="mt-4 flex justify-between items-center">
                <button
                  type="button"
                  onClick={handleBack}
                  className="text-xs font-bold uppercase tracking-wider text-text-muted hover:text-text-light transition-colors px-3 py-1.5 rounded-lg hover:bg-background cursor-pointer"
                >
                  ← Previous Step
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs font-semibold text-text-muted hover:text-accent transition-colors cursor-pointer"
                >
                  Reset
                </button>
              </div>
            )}
          </m.div>
        ) : (
          <m.div
            key="results"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
              <div>
                <h3 className="font-heading text-2xl sm:text-3xl font-extrabold text-text-light">
                  Your Top 3 Ranked Matches
                </h3>
                <p className="text-xs sm:text-sm text-text-muted mt-0.5">
                  Weighted telemetry score across all {allVehicles.length} Autovaly dossiers.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {topMatches.length >= 2 && (
                  <Link
                    href={`/compare/custom?a=${topMatches[0].vehicle.slug}&b=${topMatches[1].vehicle.slug}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent hover:bg-accent/90 text-white font-heading font-bold uppercase tracking-wider text-xs shadow-lg shadow-accent/25 transition-all touch-press active:scale-95"
                  >
                    <span>⚔️</span>
                    <span>Pit #1 vs #2</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-background border border-border-custom hover:border-accent text-text-light font-heading font-bold uppercase tracking-wider text-xs transition-colors touch-press active:scale-95 cursor-pointer"
                >
                  ↺ Start Over
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-3.5">
              {topMatches.map((entry, idx) => {
                const { vehicle, matchPct, reason } = entry;
                const accelDisplay = isImperial
                  ? Number((vehicle.specs.acceleration060 * 0.96).toFixed(1))
                  : vehicle.specs.acceleration060;

                return (
                  <m.div
                    key={vehicle.id}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.24,
                      delay: idx * 0.06,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`rounded-2xl border p-3.5 sm:p-4 bg-background/90 transition-colors ${
                      idx === 0
                        ? "border-accent/60 shadow-lg shadow-accent/10"
                        : "border-border-custom hover:border-accent/40"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-center">
                      {/* Thumbnail */}
                      <Link
                        href={`/vehicles/${vehicle.slug}`}
                        className="relative w-full sm:w-36 h-36 sm:h-24 rounded-xl overflow-hidden flex-shrink-0 group block"
                        style={{
                          background: `linear-gradient(135deg, ${vehicle.coverGradient.from}, ${vehicle.coverGradient.to})`,
                        }}
                      >
                        {vehicle.coverImage && (
                          <Image
                            src={vehicle.coverImage}
                            alt={`${vehicle.make} ${vehicle.model}`}
                            fill
                            sizes="(max-width: 640px) 100vw, 144px"
                            className="object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        )}
                        <span
                          className={`absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider shadow-md ${
                            idx === 0
                              ? "bg-accent text-white"
                              : "bg-background/90 text-text-light border border-border-custom"
                          }`}
                        >
                          #{idx + 1} Pick
                        </span>
                      </Link>

                      {/* Details */}
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <div className="min-w-0">
                            <Link
                              href={`/vehicles/${vehicle.slug}`}
                              className="font-heading text-lg sm:text-xl font-extrabold text-text-light hover:text-accent transition-colors truncate block"
                            >
                              {vehicle.year} {vehicle.make} {vehicle.model}
                            </Link>
                            <p className="text-[11px] text-text-muted truncate">
                              {vehicle.trim} • {vehicle.fuelType} • {vehicle.bodyStyle}
                            </p>
                          </div>

                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-extrabold tracking-wide border flex-shrink-0 ${
                              idx === 0
                                ? "bg-accent/15 text-accent border-accent/40"
                                : "bg-accent-cyan/10 text-accent-cyan border-accent-cyan/30"
                            }`}
                          >
                            {matchPct}% Match
                          </span>
                        </div>

                        {/* Key Specs Strip */}
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs mt-2">
                          <span className="font-bold text-text-light">
                            {vehicle.specs.powerHp.toLocaleString()}{" "}
                            <span className="text-text-muted font-semibold">HP</span>
                          </span>
                          <span className="font-bold text-text-light">
                            {accelDisplay}s{" "}
                            <span className="text-text-muted font-semibold">{accelLabel}</span>
                          </span>
                          {vehicle.priceUsd > 0 ? (
                            <Price
                              eurAmount={vehicle.priceEur}
                              usdAmount={vehicle.priceUsd}
                              className="font-bold text-accent"
                            />
                          ) : (
                            <span className="font-bold text-text-muted">Concept / TBA</span>
                          )}
                        </div>

                        {/* Why it matches bullet + CTA */}
                        <div className="mt-2.5 pt-2.5 border-t border-border-custom/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <p className="text-xs text-text-secondary flex items-start gap-1.5 leading-snug">
                            <span className="text-accent font-bold flex-shrink-0">•</span>
                            <span>
                              <strong className="text-text-light">Why it matches:</strong> {reason}
                            </span>
                          </p>
                          <Link
                            href={`/vehicles/${vehicle.slug}`}
                            className="inline-flex items-center gap-1 text-xs font-heading font-bold uppercase tracking-wider text-accent hover:underline flex-shrink-0 self-start sm:self-center"
                          >
                            <span>View Dossier</span>
                            <span aria-hidden="true">→</span>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </m.div>
                );
              })}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
