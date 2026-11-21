"use client";

import { m } from "framer-motion";
import { ComparisonData, Vehicle } from "@/lib/types";
import { getVehicleBySlug } from "@/lib/content";
import { useUnits } from "@/lib/units-context";
import { useCurrency } from "@/lib/currency-context";
import Price from "@/components/ui/Price";
import Link from "next/link";
import AnimatedCounter from "./ui/AnimatedCounter";
import { ReactNode, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import clsx from "clsx";

interface CompareSpecsProps {
  comparison: ComparisonData;
}

// Determines which value is "better" for highlighting
type Winner = "A" | "B" | "TIE" | null;

const CAR_A_COLOR = "#E8232A";
const CAR_B_COLOR = "#00D2D3";

function getWinner(valA?: number, valB?: number, lowerIsBetter = false): Winner {
  if (valA === undefined || valB === undefined || valA <= 0 || valB <= 0) return null;
  if (valA === valB) return "TIE";
  if (lowerIsBetter) return valA < valB ? "A" : "B";
  return valA > valB ? "A" : "B";
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 20;
  return Math.round(Math.max(20, Math.min(100, value)));
}

function formatAccelValue(rawSeconds: number, isImperial: boolean): number {
  if (!rawSeconds || rawSeconds <= 0) return 0;
  return isImperial ? Number((rawSeconds * 0.96).toFixed(1)) : rawSeconds;
}

function getDecimalPrecision(value: number, minDecimals = 0): number {
  if (!Number.isFinite(value) || value === 0) return minDecimals;
  const rounded1 = Math.round(value * 10) / 10;
  if (Math.abs(value - rounded1) > 0.001) return Math.max(minDecimals, 2);
  if (!Number.isInteger(value)) return Math.max(minDecimals, 1);
  return minDecimals;
}

function formatDimension(mm: number | undefined, isImperial: boolean): string {
  if (!mm || mm <= 0) return "-";
  return isImperial ? (mm / 25.4).toFixed(1) : mm.toString();
}

interface RadarPillar {
  id: "power" | "launch" | "topSpeed" | "agility" | "practicality";
  label: string;
  scoreA: number;
  scoreB: number;
  rawA: string;
  rawB: string;
}

interface ScoredCategory {
  id: string;
  label: string;
  winner: Winner;
  advantageScore: number;
  edgePhrase: string;
  pillarHint: string;
}

interface MatrixRowItem {
  id: string;
  isSame: boolean;
  element: ReactNode;
}

// High-tech SpecBar with glowing laser fill
function SpecBar({
  valueA,
  valueB,
  winner,
  suffix = "",
  decimals,
}: {
  valueA: number;
  valueB: number;
  winner: Winner;
  suffix?: string;
  decimals?: number;
}) {
  const safeA = valueA > 0 ? valueA : 0;
  const safeB = valueB > 0 ? valueB : 0;
  const max = Math.max(safeA, safeB);
  const percentA = max > 0 ? (safeA / max) * 100 : 0;
  const percentB = max > 0 ? (safeB / max) * 100 : 0;

  return (
    <div className="flex flex-col gap-3 w-full">
      <div className="flex justify-between items-end gap-2">
        <span
          className={clsx(
            "font-bold text-sm sm:text-lg transition-colors tabular-nums",
            winner === "A" ? "text-accent drop-shadow-md" : "text-text-light"
          )}
        >
          {safeA > 0 ? (
            <>
              <AnimatedCounter value={safeA} decimals={decimals} />
              {suffix}
            </>
          ) : (
            <span className="text-text-muted">—</span>
          )}
        </span>
        <span
          className={clsx(
            "font-bold text-sm sm:text-lg transition-colors tabular-nums text-right",
            winner === "B" ? "text-accent-cyan drop-shadow-md" : "text-text-light"
          )}
        >
          {safeB > 0 ? (
            <>
              <AnimatedCounter value={safeB} decimals={decimals} />
              {suffix}
            </>
          ) : (
            <span className="text-text-muted">—</span>
          )}
        </span>
      </div>
      <div className="flex gap-3 sm:gap-4 items-center">
        <div
          role="meter"
          aria-valuenow={safeA}
          aria-valuemin={0}
          aria-valuemax={max}
          aria-label={`Car A value: ${safeA}${suffix}`}
          className="flex-1 h-2 bg-background/60 rounded-full overflow-hidden flex justify-end shadow-inner relative"
        >
          <m.div
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            style={{ width: `${percentA}%`, transformOrigin: "right" }}
            transition={{ duration: 0.9, ease: "easeOut" }}
            viewport={{ once: true }}
            className={clsx(
              "h-full relative will-change-transform",
              winner === "A"
                ? "bg-accent shadow-[0_0_12px_rgba(232,35,42,0.65)]"
                : "bg-text-muted/45"
            )}
          >
            {winner === "A" && <div className="absolute inset-0 bg-white/20 animate-pulse mix-blend-overlay" />}
          </m.div>
        </div>
        <div
          role="meter"
          aria-valuenow={safeB}
          aria-valuemin={0}
          aria-valuemax={max}
          aria-label={`Car B value: ${safeB}${suffix}`}
          className="flex-1 h-2 bg-background/60 rounded-full overflow-hidden relative shadow-inner"
        >
          <m.div
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            style={{ width: `${percentB}%`, transformOrigin: "left" }}
            transition={{ duration: 0.9, ease: "easeOut" }}
            viewport={{ once: true }}
            className={clsx(
              "h-full relative will-change-transform",
              winner === "B"
                ? "bg-accent-cyan shadow-[0_0_12px_rgba(0,210,211,0.6)]"
                : "bg-text-muted/45"
            )}
          >
            {winner === "B" && <div className="absolute inset-0 bg-white/20 animate-pulse mix-blend-overlay" />}
          </m.div>
        </div>
      </div>
    </div>
  );
}

// Reverse SpecBar for things like acceleration time and curb weight (lower is better)
function SpecBarReverse({
  valueA,
  valueB,
  winner,
  suffix = "",
  decimals,
}: {
  valueA: number;
  valueB: number;
  winner: Winner;
  suffix?: string;
  decimals?: number;
}) {
  const safeA = valueA > 0 ? valueA : 0;
  const safeB = valueB > 0 ? valueB : 0;
  const validMin = Math.min(safeA > 0 ? safeA : Infinity, safeB > 0 ? safeB : Infinity);
  const percentA = safeA > 0 && Number.isFinite(validMin) ? (validMin / safeA) * 100 : 0;
  const percentB = safeB > 0 && Number.isFinite(validMin) ? (validMin / safeB) * 100 : 0;

  return (
    <div className="flex flex-col gap-3 w-full">
      <div className="flex justify-between items-end gap-2">
        <span
          className={clsx(
            "font-bold text-sm sm:text-lg transition-colors tabular-nums",
            winner === "A" ? "text-accent drop-shadow-md" : "text-text-light"
          )}
        >
          {safeA > 0 ? (
            <>
              <AnimatedCounter value={safeA} duration={1} decimals={decimals} />
              {suffix}
            </>
          ) : (
            <span className="text-text-muted">—</span>
          )}
        </span>
        <span
          className={clsx(
            "font-bold text-sm sm:text-lg transition-colors tabular-nums text-right",
            winner === "B" ? "text-accent-cyan drop-shadow-md" : "text-text-light"
          )}
        >
          {safeB > 0 ? (
            <>
              <AnimatedCounter value={safeB} duration={1} decimals={decimals} />
              {suffix}
            </>
          ) : (
            <span className="text-text-muted">—</span>
          )}
        </span>
      </div>
      <div className="flex gap-3 sm:gap-4 items-center">
        <div
          role="meter"
          aria-valuenow={safeA}
          aria-valuemin={0}
          aria-valuemax={Math.max(safeA, safeB)}
          aria-label={`Car A value: ${safeA}${suffix}`}
          className="flex-1 h-2 bg-background/60 rounded-full overflow-hidden flex justify-end shadow-inner relative"
        >
          <m.div
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            style={{ width: `${percentA}%`, transformOrigin: "right" }}
            transition={{ duration: 0.9, ease: "easeOut" }}
            viewport={{ once: true }}
            className={clsx(
              "h-full relative will-change-transform",
              winner === "A"
                ? "bg-accent shadow-[0_0_12px_rgba(232,35,42,0.65)]"
                : "bg-text-muted/45"
            )}
          >
            {winner === "A" && <div className="absolute inset-0 bg-white/20 animate-pulse mix-blend-overlay" />}
          </m.div>
        </div>
        <div
          role="meter"
          aria-valuenow={safeB}
          aria-valuemin={0}
          aria-valuemax={Math.max(safeA, safeB)}
          aria-label={`Car B value: ${safeB}${suffix}`}
          className="flex-1 h-2 bg-background/60 rounded-full overflow-hidden relative shadow-inner"
        >
          <m.div
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            style={{ width: `${percentB}%`, transformOrigin: "left" }}
            transition={{ duration: 0.9, ease: "easeOut" }}
            viewport={{ once: true }}
            className={clsx(
              "h-full relative will-change-transform",
              winner === "B"
                ? "bg-accent-cyan shadow-[0_0_12px_rgba(0,210,211,0.6)]"
                : "bg-text-muted/45"
            )}
          >
            {winner === "B" && <div className="absolute inset-0 bg-white/20 animate-pulse mix-blend-overlay" />}
          </m.div>
        </div>
      </div>
    </div>
  );
}

// Category Header
function CategoryHeader({ title }: { title: string }) {
  return (
    <div className="col-span-3 bg-surface/80 backdrop-blur-md border-y border-accent/20 py-3 px-4 md:px-6 shadow-[0_4px_24px_rgba(0,0,0,0.08)]">
      <h3 className="font-heading font-black text-lg sm:text-xl md:text-2xl tracking-widest uppercase bg-clip-text text-transparent bg-gradient-to-r from-accent via-accent to-accent-cyan">
        {title}
      </h3>
    </div>
  );
}

// Generic Spec Row
function SpecRow({
  label,
  children,
  isHoverable = true,
}: {
  label: string;
  children: ReactNode;
  isHoverable?: boolean;
}) {
  return (
    <div
      className={clsx(
        "grid grid-cols-3 items-center border-b border-border-custom last:border-b-0 transition-colors group",
        isHoverable && "hover:bg-accent/5"
      )}
    >
      <div className="p-2.5 sm:p-4 md:p-6 font-medium text-[11px] sm:text-xs md:text-sm text-text-muted flex items-center justify-center bg-background/30 border-r border-border-custom h-full uppercase tracking-widest group-hover:text-text-light transition-colors break-words text-center">
        {label}
      </div>
      {children}
    </div>
  );
}

// Text Spec Row
function TextSpecRow({
  label,
  valA,
  valB,
}: {
  label: string;
  valA: string | ReactNode;
  valB: string | ReactNode;
}) {
  return (
    <SpecRow label={label}>
      <div className="p-2.5 sm:p-4 md:p-6 text-center font-heading font-bold text-sm sm:text-lg md:text-xl text-text-light break-words">
        {valA}
      </div>
      <div className="p-2.5 sm:p-4 md:p-6 text-center font-heading font-bold text-sm sm:text-lg md:text-xl text-text-light border-l border-border-custom break-words">
        {valB}
      </div>
    </SpecRow>
  );
}

// 5-Axis SVG Telemetry Radar Chart
function TelemetryRadarChart({
  carA,
  carB,
  pillars,
}: {
  carA: Vehicle;
  carB: Vehicle;
  pillars: RadarPillar[];
}) {
  const [activeAxis, setActiveAxis] = useState<number | null>(null);
  const uid = useId().replace(/:/g, "");
  const glowAId = `radar-glow-a-${uid}`;
  const glowBId = `radar-glow-b-${uid}`;

  const cx = 200;
  const cy = 168;
  const radius = 100;
  const rings = [0.25, 0.5, 0.75, 1];

  const getPoint = (axisIndex: number, scale: number) => {
    const angle = -Math.PI / 2 + (axisIndex * 2 * Math.PI) / pillars.length;
    return {
      x: cx + Math.cos(angle) * radius * scale,
      y: cy + Math.sin(angle) * radius * scale,
      angle,
    };
  };

  const buildPolygonPoints = (scores: number[]) =>
    scores
      .map((score, idx) => {
        const pt = getPoint(idx, score / 100);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(" ");

  const pointsA = pillars.map((p, idx) => getPoint(idx, p.scoreA / 100));
  const pointsB = pillars.map((p, idx) => getPoint(idx, p.scoreB / 100));
  const polyPointsA = buildPolygonPoints(pillars.map((p) => p.scoreA));
  const polyPointsB = buildPolygonPoints(pillars.map((p) => p.scoreB));

  const avgA = Math.round(pillars.reduce((sum, p) => sum + p.scoreA, 0) / pillars.length);
  const avgB = Math.round(pillars.reduce((sum, p) => sum + p.scoreB, 0) / pillars.length);

  const labelConfigs: { x: number; y: number; anchor: "start" | "middle" | "end" }[] = [
    { x: cx, y: cy - radius - 26, anchor: "middle" },
    { x: cx + radius * 0.951 + 14, y: cy - radius * 0.309 - 4, anchor: "start" },
    { x: cx + radius * 0.588 + 14, y: cy + radius * 0.809 + 20, anchor: "middle" },
    { x: cx - radius * 0.588 - 14, y: cy + radius * 0.809 + 20, anchor: "middle" },
    { x: cx - radius * 0.951 - 14, y: cy - radius * 0.309 - 4, anchor: "end" },
  ];

  const inspectedPillar = activeAxis !== null ? pillars[activeAxis] : null;
  const ariaSummary = `5-axis telemetry radar chart comparing ${carA.make} ${carA.model} and ${carB.make} ${carB.model}: ${pillars
    .map((p) => `${p.label} ${p.scoreA} vs ${p.scoreB}`)
    .join(", ")}.`;

  return (
    <div className="flex flex-col justify-between h-full">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-accent block">
            5-Axis Telemetry Radar
          </span>
          <h3 className="font-heading font-black text-xl sm:text-2xl text-text-light tracking-tight">
            Performance &amp; Ownership Profile
          </h3>
        </div>
        <span className="text-[10px] font-mono uppercase tracking-wider px-2.5 py-1 rounded-full bg-background/80 border border-border-custom text-text-muted">
          0–100 Index
        </span>
      </div>

      {/* Responsive SVG Pentagon Radar */}
      <div className="relative flex items-center justify-center my-1">
        <svg
          viewBox="0 0 400 326"
          role="img"
          aria-label={ariaSummary}
          className="w-full max-w-[390px] h-auto select-none overflow-visible"
        >
          <defs>
            <filter id={glowAId} x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id={glowBId} x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Concentric Pentagon Rings (25%, 50%, 75%, 100%) */}
          {rings.map((level) => {
            const ringPts = pillars
              .map((_, idx) => {
                const pt = getPoint(idx, level);
                return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
              })
              .join(" ");
            return (
              <g key={level}>
                <polygon
                  points={ringPts}
                  fill={level === 1 ? "var(--background)" : "none"}
                  fillOpacity={level === 1 ? 0.35 : 0}
                  stroke="var(--border-custom)"
                  strokeWidth={level === 1 ? 1.5 : 1}
                  strokeDasharray={level === 1 ? undefined : "3 3"}
                  strokeOpacity={level === 1 ? 0.95 : 0.75}
                />
                <text
                  x={cx + 5}
                  y={cy - radius * level + 3}
                  fontSize="8.5"
                  fontFamily="var(--font-sans)"
                  fill="var(--text-muted)"
                  opacity={0.75}
                >
                  {Math.round(level * 100)}
                </text>
              </g>
            );
          })}

          {/* Axis Spokes */}
          {pillars.map((pillar, idx) => {
            const outer = getPoint(idx, 1);
            const isHighlighted = activeAxis === idx;
            return (
              <line
                key={pillar.id}
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke={isHighlighted ? "var(--text-light)" : "var(--border-custom)"}
                strokeWidth={isHighlighted ? 1.6 : 1}
                strokeOpacity={isHighlighted ? 0.85 : 0.7}
              />
            );
          })}

          {/* Car A Polygon (#E8232A Red) */}
          <m.polygon
            points={polyPointsA}
            fill={CAR_A_COLOR}
            fillOpacity={0.25}
            stroke={CAR_A_COLOR}
            strokeWidth={2.4}
            strokeLinejoin="round"
            initial={{ opacity: 0, scale: 0.82 }}
            animate={{ opacity: 1, scale: 1 }}
            style={{ transformOrigin: `${cx}px ${cy}px` }}
            transition={{ duration: 0.65, ease: "easeOut" }}
          />

          {/* Car B Polygon (#00D2D3 Cyan) */}
          <m.polygon
            points={polyPointsB}
            fill={CAR_B_COLOR}
            fillOpacity={0.25}
            stroke={CAR_B_COLOR}
            strokeWidth={2.4}
            strokeLinejoin="round"
            initial={{ opacity: 0, scale: 0.82 }}
            animate={{ opacity: 1, scale: 1 }}
            style={{ transformOrigin: `${cx}px ${cy}px` }}
            transition={{ duration: 0.65, delay: 0.08, ease: "easeOut" }}
          />

          {/* Glowing Vertex Dots — Car A */}
          {pointsA.map((pt, idx) => {
            const isHighlighted = activeAxis === idx;
            return (
              <g
                key={`dot-a-${pillars[idx].id}`}
                className="cursor-pointer"
                onMouseEnter={() => setActiveAxis(idx)}
                onMouseLeave={() => setActiveAxis(null)}
                onClick={() => setActiveAxis((prev) => (prev === idx ? null : idx))}
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHighlighted ? 9.5 : 7}
                  fill={CAR_A_COLOR}
                  fillOpacity={isHighlighted ? 0.35 : 0.22}
                />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHighlighted ? 4.8 : 3.8}
                  fill={CAR_A_COLOR}
                  stroke="var(--surface)"
                  strokeWidth={1.5}
                  filter={`url(#${glowAId})`}
                />
              </g>
            );
          })}

          {/* Glowing Vertex Dots — Car B */}
          {pointsB.map((pt, idx) => {
            const isHighlighted = activeAxis === idx;
            return (
              <g
                key={`dot-b-${pillars[idx].id}`}
                className="cursor-pointer"
                onMouseEnter={() => setActiveAxis(idx)}
                onMouseLeave={() => setActiveAxis(null)}
                onClick={() => setActiveAxis((prev) => (prev === idx ? null : idx))}
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHighlighted ? 9.5 : 7}
                  fill={CAR_B_COLOR}
                  fillOpacity={isHighlighted ? 0.35 : 0.22}
                />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHighlighted ? 4.8 : 3.8}
                  fill={CAR_B_COLOR}
                  stroke="var(--surface)"
                  strokeWidth={1.5}
                  filter={`url(#${glowBId})`}
                />
              </g>
            );
          })}

          {/* Axis Labels + Dual Score Readouts */}
          {pillars.map((pillar, idx) => {
            const cfg = labelConfigs[idx];
            const isHighlighted = activeAxis === idx;
            return (
              <g
                key={`label-${pillar.id}`}
                className="cursor-pointer"
                onMouseEnter={() => setActiveAxis(idx)}
                onMouseLeave={() => setActiveAxis(null)}
                onClick={() => setActiveAxis((prev) => (prev === idx ? null : idx))}
              >
                <text
                  x={cfg.x}
                  y={cfg.y}
                  textAnchor={cfg.anchor}
                  fontSize="11"
                  fontWeight={800}
                  letterSpacing="0.06em"
                  fill={isHighlighted ? "var(--text-light)" : "var(--text-secondary)"}
                  style={{ textTransform: "uppercase" }}
                >
                  {pillar.label}
                </text>
                <text
                  x={cfg.x}
                  y={cfg.y + 14}
                  textAnchor={cfg.anchor}
                  fontSize="10.5"
                  fontWeight={700}
                  className="tabular-nums"
                >
                  <tspan fill={CAR_A_COLOR}>{pillar.scoreA}</tspan>
                  <tspan fill="var(--text-muted)"> · </tspan>
                  <tspan fill={CAR_B_COLOR}>{pillar.scoreB}</tspan>
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Axis Telemetry Readout Strip */}
      <div className="mb-3 min-h-[38px] flex items-center justify-center rounded-xl bg-background/60 border border-border-custom/80 px-3 py-2 text-xs">
        {inspectedPillar ? (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
            <span className="font-extrabold uppercase tracking-wider text-text-light">
              {inspectedPillar.label}:
            </span>
            <span className="font-bold text-accent tabular-nums">
              {carA.model} {inspectedPillar.rawA} ({inspectedPillar.scoreA})
            </span>
            <span className="text-text-muted">vs</span>
            <span className="font-bold text-accent-cyan tabular-nums">
              {carB.model} {inspectedPillar.rawB} ({inspectedPillar.scoreB})
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {pillars.map((pillar, idx) => (
              <button
                key={pillar.id}
                type="button"
                onClick={() => setActiveAxis(idx)}
                className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider text-text-muted hover:text-text-light hover:bg-surface-hover transition-colors cursor-pointer"
              >
                {pillar.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Radar Legend */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="flex items-center justify-between gap-2 rounded-xl bg-background/70 border border-accent/30 px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-3 h-3 rounded-full shrink-0 shadow-[0_0_8px_rgba(232,35,42,0.8)]"
              style={{ backgroundColor: CAR_A_COLOR }}
              aria-hidden="true"
            />
            <span className="text-xs font-bold text-text-light truncate">
              {carA.make} {carA.model}
            </span>
          </div>
          <span className="text-xs font-black tabular-nums text-accent shrink-0">{avgA}/100</span>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl bg-background/70 border border-accent-cyan/30 px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-3 h-3 rounded-full shrink-0 shadow-[0_0_8px_rgba(0,210,211,0.8)]"
              style={{ backgroundColor: CAR_B_COLOR }}
              aria-hidden="true"
            />
            <span className="text-xs font-bold text-text-light truncate">
              {carB.make} {carB.model}
            </span>
          </div>
          <span className="text-xs font-black tabular-nums text-accent-cyan shrink-0">{avgB}/100</span>
        </div>
      </div>
    </div>
  );
}

// Inner component with non-null Car A and Car B so all hooks run unconditionally
function CompareSpecsContent({ carA, carB }: { carA: Vehicle; carB: Vehicle }) {
  const {
    units,
    toggleUnits,
    accelLabel,
    speedUnit,
    distanceUnit,
    weightUnit,
    volumeUnit,
    convertSpeed,
    convertDistance,
    convertWeight,
    convertVolume,
  } = useUnits();
  const { currency, formatPrice } = useCurrency();

  const [differencesOnly, setDifferencesOnly] = useState(false);
  const [shareState, setShareState] = useState<"idle" | "copied" | "shared">("idle");
  const shareTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (shareTimerRef.current) clearTimeout(shareTimerRef.current);
    };
  }, []);

  const isImperial = units === "imperial";
  const hasEVSpecs = Boolean(carA.evSpecs || carB.evSpecs);
  const bothEVs = Boolean(
    carA.evSpecs?.rangeKm &&
      carA.evSpecs.rangeKm > 0 &&
      carB.evSpecs?.rangeKm &&
      carB.evSpecs.rangeKm > 0
  );

  // Active currency price resolution (fallback to alternate currency if primary is 0)
  const priceA =
    currency === "USD"
      ? carA.priceUsd > 0
        ? carA.priceUsd
        : carA.priceEur
      : carA.priceEur > 0
        ? carA.priceEur
        : carA.priceUsd;
  const priceB =
    currency === "USD"
      ? carB.priceUsd > 0
        ? carB.priceUsd
        : carB.priceEur
      : carB.priceEur > 0
        ? carB.priceEur
        : carB.priceUsd;

  // Converted display values (winners & equality always come from raw metric values so unit toggling never flips outcomes)
  const displayAccelA = formatAccelValue(carA.specs.acceleration060 || 0, isImperial);
  const displayAccelB = formatAccelValue(carB.specs.acceleration060 || 0, isImperial);
  const accelDecimals = Math.max(
    getDecimalPrecision(displayAccelA, 1),
    getDecimalPrecision(displayAccelB, 1)
  );

  const displaySpeedA = convertSpeed(carA.specs.topSpeedKmh || 0);
  const displaySpeedB = convertSpeed(carB.specs.topSpeedKmh || 0);

  const displayWeightA = convertWeight(carA.specs.weightKg || 0);
  const displayWeightB = convertWeight(carB.specs.weightKg || 0);

  const displayCargoA = convertVolume(carA.specs.cargoLiters || 0);
  const displayCargoB = convertVolume(carB.specs.cargoLiters || 0);
  const cargoDecimals = isImperial ? 1 : 0;

  const displayRangeA = convertDistance(
    carA.evSpecs?.rangeKm || 0,
    carA.evSpecs?.rangeMiles && carA.evSpecs.rangeMiles > 0 ? carA.evSpecs.rangeMiles : undefined
  );
  const displayRangeB = convertDistance(
    carB.evSpecs?.rangeKm || 0,
    carB.evSpecs?.rangeMiles && carB.evSpecs.rangeMiles > 0 ? carB.evSpecs.rangeMiles : undefined
  );

  const batteryDecimals = Math.max(
    getDecimalPrecision(carA.evSpecs?.batteryKwh || 0, 0),
    getDecimalPrecision(carB.evSpecs?.batteryKwh || 0, 0)
  );

  // 1. Compute 5-Axis Telemetry Radar Pillars (20–100 scale)
  const radarPillars = useMemo<RadarPillar[]>(() => {
    // Pillar 1: Power (relative to max(carA, carB, 400))
    const maxPower = Math.max(carA.specs.powerHp || 0, carB.specs.powerHp || 0, 400);
    const powerScoreA = clampScore(((carA.specs.powerHp || 0) / maxPower) * 100);
    const powerScoreB = clampScore(((carB.specs.powerHp || 0) / maxPower) * 100);

    // Pillar 2: Launch (inverse of acceleration060: faster = higher score)
    const rawAccelA = carA.specs.acceleration060 || 0;
    const rawAccelB = carB.specs.acceleration060 || 0;
    const fastestRef = Math.min(
      rawAccelA > 0 ? rawAccelA : 12,
      rawAccelB > 0 ? rawAccelB : 12,
      2.5
    );
    const launchScoreA = rawAccelA > 0 ? clampScore((fastestRef / rawAccelA) * 100) : 20;
    const launchScoreB = rawAccelB > 0 ? clampScore((fastestRef / rawAccelB) * 100) : 20;

    // Pillar 3: Top Speed (relative to max)
    const maxSpeed = Math.max(carA.specs.topSpeedKmh || 0, carB.specs.topSpeedKmh || 0, 260);
    const speedScoreA = clampScore(((carA.specs.topSpeedKmh || 0) / maxSpeed) * 100);
    const speedScoreB = clampScore(((carB.specs.topSpeedKmh || 0) / maxSpeed) * 100);

    // Pillar 4: Agility / Lightness (inverse of weightKg: lighter = higher score)
    const rawWeightA = carA.specs.weightKg || 0;
    const rawWeightB = carB.specs.weightKg || 0;
    const lightestRef = Math.min(
      rawWeightA > 0 ? rawWeightA : 2500,
      rawWeightB > 0 ? rawWeightB : 2500,
      1250
    );
    const agilityScoreA = rawWeightA > 0 ? clampScore((lightestRef / rawWeightA) * 100) : 20;
    const agilityScoreB = rawWeightB > 0 ? clampScore((lightestRef / rawWeightB) * 100) : 20;

    // Pillar 5: Practicality / Range (evSpecs.rangeKm if both EVs, else cargo + seating + value efficiency)
    let fifthLabel = "Practicality";
    let fifthScoreA = 20;
    let fifthScoreB = 20;
    let fifthRawA = "-";
    let fifthRawB = "-";

    if (bothEVs && carA.evSpecs && carB.evSpecs) {
      fifthLabel = "EV Range";
      const maxRange = Math.max(carA.evSpecs.rangeKm, carB.evSpecs.rangeKm, 550);
      fifthScoreA = clampScore((carA.evSpecs.rangeKm / maxRange) * 100);
      fifthScoreB = clampScore((carB.evSpecs.rangeKm / maxRange) * 100);
      fifthRawA = `${displayRangeA.toLocaleString()} ${distanceUnit}`;
      fifthRawB = `${displayRangeB.toLocaleString()} ${distanceUnit}`;
    } else {
      const maxCargo = Math.max(carA.specs.cargoLiters || 0, carB.specs.cargoLiters || 0, 500);
      const cargoSubA = ((carA.specs.cargoLiters || 0) / maxCargo) * 100;
      const cargoSubB = ((carB.specs.cargoLiters || 0) / maxCargo) * 100;

      const maxSeats = Math.max(
        carA.specs.seatingCapacity || 0,
        carB.specs.seatingCapacity || 0,
        5
      );
      const seatSubA = ((carA.specs.seatingCapacity || 0) / maxSeats) * 100;
      const seatSubB = ((carB.specs.seatingCapacity || 0) / maxSeats) * 100;

      let valueSubA = 50;
      let valueSubB = 50;
      if (priceA > 0 && priceB > 0) {
        const minP = Math.min(priceA, priceB);
        valueSubA = (minP / priceA) * 100;
        valueSubB = (minP / priceB) * 100;
      }

      fifthScoreA = clampScore(cargoSubA * 0.45 + seatSubA * 0.3 + valueSubA * 0.25);
      fifthScoreB = clampScore(cargoSubB * 0.45 + seatSubB * 0.3 + valueSubB * 0.25);
      fifthRawA = `${displayCargoA} ${volumeUnit} · ${carA.specs.seatingCapacity || "-"} seats`;
      fifthRawB = `${displayCargoB} ${volumeUnit} · ${carB.specs.seatingCapacity || "-"} seats`;
    }

    return [
      {
        id: "power",
        label: "Power",
        scoreA: powerScoreA,
        scoreB: powerScoreB,
        rawA: carA.specs.powerHp ? `${carA.specs.powerHp.toLocaleString()} hp` : "—",
        rawB: carB.specs.powerHp ? `${carB.specs.powerHp.toLocaleString()} hp` : "—",
      },
      {
        id: "launch",
        label: "Launch",
        scoreA: launchScoreA,
        scoreB: launchScoreB,
        rawA: displayAccelA > 0 ? `${displayAccelA.toFixed(accelDecimals)} s` : "—",
        rawB: displayAccelB > 0 ? `${displayAccelB.toFixed(accelDecimals)} s` : "—",
      },
      {
        id: "topSpeed",
        label: "Top Speed",
        scoreA: speedScoreA,
        scoreB: speedScoreB,
        rawA: displaySpeedA > 0 ? `${displaySpeedA} ${speedUnit}` : "—",
        rawB: displaySpeedB > 0 ? `${displaySpeedB} ${speedUnit}` : "—",
      },
      {
        id: "agility",
        label: "Agility",
        scoreA: agilityScoreA,
        scoreB: agilityScoreB,
        rawA: displayWeightA > 0 ? `${displayWeightA.toLocaleString()} ${weightUnit}` : "—",
        rawB: displayWeightB > 0 ? `${displayWeightB.toLocaleString()} ${weightUnit}` : "—",
      },
      {
        id: "practicality",
        label: fifthLabel,
        scoreA: fifthScoreA,
        scoreB: fifthScoreB,
        rawA: fifthRawA,
        rawB: fifthRawB,
      },
    ];
  }, [
    carA,
    carB,
    bothEVs,
    priceA,
    priceB,
    displayAccelA,
    displayAccelB,
    accelDecimals,
    displaySpeedA,
    displaySpeedB,
    speedUnit,
    displayWeightA,
    displayWeightB,
    weightUnit,
    displayCargoA,
    displayCargoB,
    volumeUnit,
    displayRangeA,
    displayRangeB,
    distanceUnit,
  ]);

  // 2. Category Win Scorecard & Dynamic 2-Sentence Autovaly Telemetry Verdict
  const scorecard = useMemo(() => {
    const categories: ScoredCategory[] = [];

    // Price (lower is better, only if both > 0)
    const priceWinner = getWinner(priceA, priceB, true);
    if (priceWinner !== null) {
      const winnerCar = priceWinner === "A" ? carA : carB;
      const diffPct = Math.abs(priceA - priceB) / Math.max(priceA, priceB);
      categories.push({
        id: "price",
        label: "Starting Price",
        winner: priceWinner,
        advantageScore: diffPct * 1.15,
        edgePhrase: `sharper value starting at ${formatPrice(winnerCar.priceEur, winnerCar.priceUsd)}`,
        pillarHint: "lower acquisition cost",
      });
    }

    // Horsepower
    const hpWinner = getWinner(carA.specs.powerHp, carB.specs.powerHp);
    if (hpWinner !== null) {
      const diff = Math.abs(carA.specs.powerHp - carB.specs.powerHp);
      const ratio = diff / Math.min(carA.specs.powerHp, carB.specs.powerHp);
      categories.push({
        id: "power",
        label: "Horsepower",
        winner: hpWinner,
        advantageScore: ratio * 1.3,
        edgePhrase: `+${diff.toLocaleString()} hp more output (${Math.max(carA.specs.powerHp, carB.specs.powerHp).toLocaleString()} hp)`,
        pillarHint: "outright horsepower",
      });
    }

    // Torque
    const torqueWinner = getWinner(carA.specs.torqueNm, carB.specs.torqueNm);
    if (torqueWinner !== null) {
      const diff = Math.abs(carA.specs.torqueNm - carB.specs.torqueNm);
      const ratio = diff / Math.min(carA.specs.torqueNm, carB.specs.torqueNm);
      categories.push({
        id: "torque",
        label: "Torque",
        winner: torqueWinner,
        advantageScore: ratio * 1.1,
        edgePhrase: `+${diff.toLocaleString()} Nm more torque (${Math.max(carA.specs.torqueNm, carB.specs.torqueNm).toLocaleString()} Nm)`,
        pillarHint: "mid-range pulling power",
      });
    }

    // Acceleration (lower is better)
    const accelWinner = getWinner(carA.specs.acceleration060, carB.specs.acceleration060, true);
    if (accelWinner !== null) {
      const rawDiff = Math.abs(carA.specs.acceleration060 - carB.specs.acceleration060);
      const ratio = rawDiff / Math.max(carA.specs.acceleration060, carB.specs.acceleration060);
      const dispDiff = Math.abs(displayAccelA - displayAccelB);
      const bestDisp = Math.min(displayAccelA, displayAccelB);
      categories.push({
        id: "accel",
        label: accelLabel,
        winner: accelWinner,
        advantageScore: ratio * 1.35,
        edgePhrase: `a ${dispDiff.toFixed(accelDecimals)} s quicker ${accelLabel} sprint (${bestDisp.toFixed(accelDecimals)} s)`,
        pillarHint: "explosive launch pace",
      });
    }

    // Top Speed
    const speedWinner = getWinner(carA.specs.topSpeedKmh, carB.specs.topSpeedKmh);
    if (speedWinner !== null) {
      const rawDiff = Math.abs(carA.specs.topSpeedKmh - carB.specs.topSpeedKmh);
      const ratio = rawDiff / Math.min(carA.specs.topSpeedKmh, carB.specs.topSpeedKmh);
      const dispDiff = Math.abs(displaySpeedA - displaySpeedB);
      const bestDisp = Math.max(displaySpeedA, displaySpeedB);
      categories.push({
        id: "topSpeed",
        label: "Top Speed",
        winner: speedWinner,
        advantageScore: ratio * 1.2,
        edgePhrase: `+${dispDiff} ${speedUnit} higher top speed (${bestDisp} ${speedUnit})`,
        pillarHint: "top-end velocity",
      });
    }

    // Weight (lower is better)
    const weightWinner = getWinner(carA.specs.weightKg, carB.specs.weightKg, true);
    if (weightWinner !== null) {
      const rawDiff = Math.abs(carA.specs.weightKg - carB.specs.weightKg);
      const ratio = rawDiff / Math.max(carA.specs.weightKg, carB.specs.weightKg);
      const dispDiff = Math.abs(displayWeightA - displayWeightB);
      categories.push({
        id: "weight",
        label: "Curb Weight",
        winner: weightWinner,
        advantageScore: ratio * 1.05,
        edgePhrase: `${dispDiff.toLocaleString()} ${weightUnit} lighter curb weight`,
        pillarHint: "lightweight cornering agility",
      });
    }

    // Cargo Volume
    const cargoWinner = getWinner(carA.specs.cargoLiters, carB.specs.cargoLiters);
    if (cargoWinner !== null) {
      const rawDiff = Math.abs(carA.specs.cargoLiters - carB.specs.cargoLiters);
      const ratio = Math.min(rawDiff / Math.min(carA.specs.cargoLiters, carB.specs.cargoLiters), 1.0);
      const dispDiff = Number(Math.abs(displayCargoA - displayCargoB).toFixed(cargoDecimals));
      categories.push({
        id: "cargo",
        label: "Cargo Space",
        winner: cargoWinner,
        advantageScore: ratio * 0.85,
        edgePhrase: `${dispDiff} ${volumeUnit} more cargo capacity`,
        pillarHint: "everyday luggage practicality",
      });
    }

    // EV Range / Battery / Peak Charging (when both vehicles have EV figures)
    if (hasEVSpecs) {
      const rangeWinner = getWinner(carA.evSpecs?.rangeKm, carB.evSpecs?.rangeKm);
      if (rangeWinner !== null && carA.evSpecs && carB.evSpecs) {
        const rawDiff = Math.abs(carA.evSpecs.rangeKm - carB.evSpecs.rangeKm);
        const ratio = rawDiff / Math.min(carA.evSpecs.rangeKm, carB.evSpecs.rangeKm);
        const dispDiff = Math.abs(displayRangeA - displayRangeB);
        const bestDisp = Math.max(displayRangeA, displayRangeB);
        categories.push({
          id: "evRange",
          label: isImperial ? "EPA Range" : "WLTP Range",
          winner: rangeWinner,
          advantageScore: ratio * 1.3,
          edgePhrase: `+${dispDiff.toLocaleString()} ${distanceUnit} more electric range (${bestDisp.toLocaleString()} ${distanceUnit})`,
          pillarHint: "long-distance touring range",
        });
      }

      const batteryWinner = getWinner(carA.evSpecs?.batteryKwh, carB.evSpecs?.batteryKwh);
      if (batteryWinner !== null && carA.evSpecs && carB.evSpecs) {
        const diff = Number(Math.abs(carA.evSpecs.batteryKwh - carB.evSpecs.batteryKwh).toFixed(1));
        const ratio = diff / Math.min(carA.evSpecs.batteryKwh, carB.evSpecs.batteryKwh);
        categories.push({
          id: "evBattery",
          label: "Battery",
          winner: batteryWinner,
          advantageScore: ratio * 0.9,
          edgePhrase: `a ${diff} kWh larger battery pack`,
          pillarHint: "total energy reserve",
        });
      }

      const chargeWinner = getWinner(carA.evSpecs?.chargingSpeedKw, carB.evSpecs?.chargingSpeedKw);
      if (chargeWinner !== null && carA.evSpecs && carB.evSpecs) {
        const diff = Math.abs(carA.evSpecs.chargingSpeedKw - carB.evSpecs.chargingSpeedKw);
        const ratio = diff / Math.min(carA.evSpecs.chargingSpeedKw, carB.evSpecs.chargingSpeedKw);
        const bestKw = Math.max(carA.evSpecs.chargingSpeedKw, carB.evSpecs.chargingSpeedKw);
        categories.push({
          id: "evCharging",
          label: "Peak Charging",
          winner: chargeWinner,
          advantageScore: ratio * 1.15,
          edgePhrase: `+${diff} kW faster DC fast charging (${bestKw} kW peak)`,
          pillarHint: "rapid road-trip charging",
        });
      }
    }

    const winsA = categories
      .filter((c) => c.winner === "A")
      .sort((a, b) => b.advantageScore - a.advantageScore);
    const winsB = categories
      .filter((c) => c.winner === "B")
      .sort((a, b) => b.advantageScore - a.advantageScore);
    const ties = categories.filter((c) => c.winner === "TIE");

    const countA = winsA.length;
    const countB = winsB.length;
    const totalScored = categories.length;

    let headline = `All Square ${countA}–${countB}`;
    let leaderSide: "A" | "B" | "TIE" = "TIE";
    if (countA > countB) {
      headline = `${carA.make} ${carA.model} leads ${countA}–${countB}`;
      leaderSide = "A";
    } else if (countB > countA) {
      headline = `${carB.make} ${carB.model} leads ${countB}–${countA}`;
      leaderSide = "B";
    }

    // Dynamic 2-sentence Autovaly Telemetry Verdict
    let sentence1 = "";
    let sentence2 = "";

    const topA = winsA[0];
    const secondA = winsA[1];
    const topB = winsB[0];
    const secondB = winsB[1];

    if (leaderSide === "A") {
      sentence1 =
        topA && secondA
          ? `The ${carA.make} ${carA.model} takes the telemetry crown (${countA}–${countB}), led by ${topA.edgePhrase} alongside ${secondA.edgePhrase}.`
          : topA
            ? `The ${carA.make} ${carA.model} edges ahead on the scorecard (${countA}–${countB}), driven primarily by ${topA.edgePhrase}.`
            : `The ${carA.make} ${carA.model} leads the scorecard (${countA}–${countB}) across the measured telemetry categories.`;

      if (topB) {
        sentence2 = `However, the ${carB.make} ${carB.model} counters strongly with ${topB.edgePhrase}, making it the smarter pick when ${topB.pillarHint} tops your priority list.`;
      } else {
        const bestPillarB = [...radarPillars].sort((x, y) => y.scoreB - x.scoreB)[0];
        sentence2 = `Even in a category sweep, the ${carB.make} ${carB.model} stays most competitive in ${bestPillarB.label.toLowerCase()} (${bestPillarB.scoreB}/100) while offering distinct ${carB.fuelType} ${carB.bodyStyle.toLowerCase()} appeal.`;
      }
    } else if (leaderSide === "B") {
      sentence1 =
        topB && secondB
          ? `The ${carB.make} ${carB.model} takes the telemetry crown (${countB}–${countA}), led by ${topB.edgePhrase} alongside ${secondB.edgePhrase}.`
          : topB
            ? `The ${carB.make} ${carB.model} edges ahead on the scorecard (${countB}–${countA}), driven primarily by ${topB.edgePhrase}.`
            : `The ${carB.make} ${carB.model} leads the scorecard (${countB}–${countA}) across the measured telemetry categories.`;

      if (topA) {
        sentence2 = `However, the ${carA.make} ${carA.model} counters strongly with ${topA.edgePhrase}, making it the smarter pick when ${topA.pillarHint} tops your priority list.`;
      } else {
        const bestPillarA = [...radarPillars].sort((x, y) => y.scoreA - x.scoreA)[0];
        sentence2 = `Even in a category sweep, the ${carA.make} ${carA.model} stays most competitive in ${bestPillarA.label.toLowerCase()} (${bestPillarA.scoreA}/100) while offering distinct ${carA.fuelType} ${carA.bodyStyle.toLowerCase()} appeal.`;
      }
    } else {
      sentence1 = topA
        ? `This head-to-head finishes in a ${countA}–${countB} telemetry dead heat, with the ${carA.make} ${carA.model} asserting its edge through ${topA.edgePhrase}.`
        : `Both contenders finish dead even at ${countA}–${countB} across every scored metric on our telemetry sheet.`;

      sentence2 = topB
        ? `In reply, the ${carB.make} ${carB.model} balances the ledger with ${topB.edgePhrase}, leaving your choice down to ${topA?.pillarHint ?? "driving character"} versus ${topB.pillarHint}.`
        : `With nearly identical instrumented numbers on paper, cabin ergonomics and brand heritage become the decisive tie-breakers.`;
    }

    return {
      winsA,
      winsB,
      ties,
      countA,
      countB,
      totalScored,
      headline,
      leaderSide,
      verdict: `${sentence1} ${sentence2}`,
    };
  }, [
    carA,
    carB,
    priceA,
    priceB,
    formatPrice,
    accelLabel,
    displayAccelA,
    displayAccelB,
    accelDecimals,
    displaySpeedA,
    displaySpeedB,
    speedUnit,
    displayWeightA,
    displayWeightB,
    weightUnit,
    displayCargoA,
    displayCargoB,
    cargoDecimals,
    volumeUnit,
    hasEVSpecs,
    isImperial,
    displayRangeA,
    displayRangeB,
    distanceUnit,
    radarPillars,
  ]);

  // 3. 1-Tap Share Matchup handler (native share on touch devices or clipboard copy with ✓ Copied!)
  const handleShareMatchup = useCallback(async () => {
    if (typeof window === "undefined") return;
    const url = window.location.href;
    const title = `${carA.make} ${carA.model} vs ${carB.make} ${carB.model} | Autovaly`;
    const text = `${scorecard.headline} — inspect the full 5-axis telemetry radar & spec matrix on Autovaly.`;

    const triggerFeedback = (state: "copied" | "shared") => {
      setShareState(state);
      if (shareTimerRef.current) clearTimeout(shareTimerRef.current);
      shareTimerRef.current = setTimeout(() => {
        setShareState("idle");
      }, 2200);
    };

    const isCoarsePointer =
      typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;

    if (isCoarsePointer && typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        triggerFeedback("shared");
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        // Fall through to clipboard copy
      }
    }

    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        triggerFeedback("copied");
        return;
      }
    } catch {
      // Fall through to legacy textarea copy fallback
    }

    try {
      const textarea = document.createElement("textarea");
      textarea.value = url;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      triggerFeedback("copied");
    } catch {
      // Ignore if environment blocks clipboard access completely
    }
  }, [carA.make, carA.model, carB.make, carB.model, scorecard.headline]);

  // 4. Construct Matrix Rows with equality flags for "Differences Only" filtering
  const priceRowWinner = getWinner(priceA, priceB, true);

  const powertrainRows: MatrixRowItem[] = [
    {
      id: "price",
      isSame: priceA === priceB,
      element: (
        <SpecRow key="price" label="Starting Price">
          <div
            className={clsx(
              "p-2.5 sm:p-4 md:p-6 text-center font-heading font-bold text-sm sm:text-lg md:text-xl break-words",
              priceRowWinner === "A" ? "text-accent" : "text-text-light"
            )}
          >
            <Price eurAmount={carA.priceEur} usdAmount={carA.priceUsd} />
          </div>
          <div
            className={clsx(
              "p-2.5 sm:p-4 md:p-6 text-center font-heading font-bold text-sm sm:text-lg md:text-xl border-l border-border-custom break-words",
              priceRowWinner === "B" ? "text-accent-cyan" : "text-text-light"
            )}
          >
            <Price eurAmount={carB.priceEur} usdAmount={carB.priceUsd} />
          </div>
        </SpecRow>
      ),
    },
    {
      id: "horsepower",
      isSame: (carA.specs.powerHp || 0) === (carB.specs.powerHp || 0),
      element: (
        <SpecRow key="horsepower" label="Horsepower">
          <div className="col-span-2 p-2.5 sm:p-4 md:p-6">
            <SpecBar
              valueA={carA.specs.powerHp || 0}
              valueB={carB.specs.powerHp || 0}
              winner={getWinner(carA.specs.powerHp, carB.specs.powerHp)}
              suffix=" hp"
              decimals={0}
            />
          </div>
        </SpecRow>
      ),
    },
    {
      id: "torque",
      isSame: (carA.specs.torqueNm || 0) === (carB.specs.torqueNm || 0),
      element: (
        <SpecRow key="torque" label="Torque">
          <div className="col-span-2 p-2.5 sm:p-4 md:p-6">
            <SpecBar
              valueA={carA.specs.torqueNm || 0}
              valueB={carB.specs.torqueNm || 0}
              winner={getWinner(carA.specs.torqueNm, carB.specs.torqueNm)}
              suffix=" Nm"
              decimals={0}
            />
          </div>
        </SpecRow>
      ),
    },
    {
      id: "acceleration",
      isSame: (carA.specs.acceleration060 || 0) === (carB.specs.acceleration060 || 0),
      element: (
        <SpecRow key="acceleration" label={accelLabel}>
          <div className="col-span-2 p-2.5 sm:p-4 md:p-6">
            <SpecBarReverse
              valueA={displayAccelA}
              valueB={displayAccelB}
              winner={getWinner(carA.specs.acceleration060, carB.specs.acceleration060, true)}
              suffix=" s"
              decimals={accelDecimals}
            />
          </div>
        </SpecRow>
      ),
    },
    {
      id: "topSpeed",
      isSame: (carA.specs.topSpeedKmh || 0) === (carB.specs.topSpeedKmh || 0),
      element: (
        <SpecRow key="topSpeed" label="Top Speed">
          <div className="col-span-2 p-2.5 sm:p-4 md:p-6">
            <SpecBar
              valueA={displaySpeedA}
              valueB={displaySpeedB}
              winner={getWinner(carA.specs.topSpeedKmh, carB.specs.topSpeedKmh)}
              suffix={` ${speedUnit}`}
              decimals={0}
            />
          </div>
        </SpecRow>
      ),
    },
    {
      id: "drivetrain",
      isSame:
        (carA.specs.drivetrain || "").trim().toUpperCase() ===
        (carB.specs.drivetrain || "").trim().toUpperCase(),
      element: (
        <TextSpecRow
          key="drivetrain"
          label="Drivetrain"
          valA={carA.specs.drivetrain}
          valB={carB.specs.drivetrain}
        />
      ),
    },
  ];

  const lwhRawA = `${carA.specs.lengthMm || 0}/${carA.specs.widthMm || 0}/${carA.specs.heightMm || 0}`;
  const lwhRawB = `${carB.specs.lengthMm || 0}/${carB.specs.widthMm || 0}/${carB.specs.heightMm || 0}`;
  const dimUnit = isImperial ? "in" : "mm";

  const dimensionsRows: MatrixRowItem[] = [
    {
      id: "weight",
      isSame: (carA.specs.weightKg || 0) === (carB.specs.weightKg || 0),
      element: (
        <SpecRow key="weight" label={`Weight (${weightUnit})`}>
          <div className="col-span-2 p-2.5 sm:p-4 md:p-6">
            <SpecBarReverse
              valueA={displayWeightA}
              valueB={displayWeightB}
              winner={getWinner(carA.specs.weightKg, carB.specs.weightKg, true)}
              suffix={` ${weightUnit}`}
              decimals={0}
            />
          </div>
        </SpecRow>
      ),
    },
    {
      id: "dimensions",
      isSame: lwhRawA === lwhRawB,
      element: (
        <TextSpecRow
          key="dimensions"
          label={`L / W / H (${dimUnit})`}
          valA={`${formatDimension(carA.specs.lengthMm, isImperial)} / ${formatDimension(carA.specs.widthMm, isImperial)} / ${formatDimension(carA.specs.heightMm, isImperial)}`}
          valB={`${formatDimension(carB.specs.lengthMm, isImperial)} / ${formatDimension(carB.specs.widthMm, isImperial)} / ${formatDimension(carB.specs.heightMm, isImperial)}`}
        />
      ),
    },
    {
      id: "wheelbase",
      isSame: (carA.specs.wheelbaseMm || 0) === (carB.specs.wheelbaseMm || 0),
      element: (
        <TextSpecRow
          key="wheelbase"
          label={`Wheelbase (${dimUnit})`}
          valA={formatDimension(carA.specs.wheelbaseMm, isImperial)}
          valB={formatDimension(carB.specs.wheelbaseMm, isImperial)}
        />
      ),
    },
    {
      id: "cargo",
      isSame: (carA.specs.cargoLiters || 0) === (carB.specs.cargoLiters || 0),
      element: (
        <SpecRow key="cargo" label="Cargo Volume">
          <div className="col-span-2 p-2.5 sm:p-4 md:p-6">
            <SpecBar
              valueA={displayCargoA}
              valueB={displayCargoB}
              winner={getWinner(carA.specs.cargoLiters, carB.specs.cargoLiters)}
              suffix={` ${volumeUnit}`}
              decimals={cargoDecimals}
            />
          </div>
        </SpecRow>
      ),
    },
    {
      id: "seating",
      isSame: (carA.specs.seatingCapacity || 0) === (carB.specs.seatingCapacity || 0),
      element: (
        <TextSpecRow
          key="seating"
          label="Seating"
          valA={carA.specs.seatingCapacity?.toString() || "-"}
          valB={carB.specs.seatingCapacity?.toString() || "-"}
        />
      ),
    },
  ];

  const evRows: MatrixRowItem[] = hasEVSpecs
    ? [
        {
          id: "evRange",
          isSame: (carA.evSpecs?.rangeKm || 0) === (carB.evSpecs?.rangeKm || 0),
          element: (
            <SpecRow key="evRange" label={isImperial ? "EPA Range" : "WLTP Range"}>
              <div className="col-span-2 p-2.5 sm:p-4 md:p-6">
                <SpecBar
                  valueA={displayRangeA}
                  valueB={displayRangeB}
                  winner={getWinner(carA.evSpecs?.rangeKm || 0, carB.evSpecs?.rangeKm || 0)}
                  suffix={` ${distanceUnit}`}
                  decimals={0}
                />
              </div>
            </SpecRow>
          ),
        },
        {
          id: "evBattery",
          isSame: (carA.evSpecs?.batteryKwh || 0) === (carB.evSpecs?.batteryKwh || 0),
          element: (
            <SpecRow key="evBattery" label="Battery Capacity">
              <div className="col-span-2 p-2.5 sm:p-4 md:p-6">
                <SpecBar
                  valueA={carA.evSpecs?.batteryKwh || 0}
                  valueB={carB.evSpecs?.batteryKwh || 0}
                  winner={getWinner(carA.evSpecs?.batteryKwh || 0, carB.evSpecs?.batteryKwh || 0)}
                  suffix=" kWh"
                  decimals={batteryDecimals}
                />
              </div>
            </SpecRow>
          ),
        },
        {
          id: "evCharging",
          isSame: (carA.evSpecs?.chargingSpeedKw || 0) === (carB.evSpecs?.chargingSpeedKw || 0),
          element: (
            <SpecRow key="evCharging" label="Peak Charging">
              <div className="col-span-2 p-2.5 sm:p-4 md:p-6">
                <SpecBar
                  valueA={carA.evSpecs?.chargingSpeedKw || 0}
                  valueB={carB.evSpecs?.chargingSpeedKw || 0}
                  winner={getWinner(
                    carA.evSpecs?.chargingSpeedKw || 0,
                    carB.evSpecs?.chargingSpeedKw || 0
                  )}
                  suffix=" kW"
                  decimals={0}
                />
              </div>
            </SpecRow>
          ),
        },
        {
          id: "evChargeTime",
          isSame:
            (carA.evSpecs?.chargingTime1080 || "-").trim() ===
            (carB.evSpecs?.chargingTime1080 || "-").trim(),
          element: (
            <TextSpecRow
              key="evChargeTime"
              label="Charge Time (10-80%)"
              valA={carA.evSpecs?.chargingTime1080 || "-"}
              valB={carB.evSpecs?.chargingTime1080 || "-"}
            />
          ),
        },
        {
          id: "evEfficiency",
          isSame:
            (carA.evSpecs?.efficiency || "-").trim() ===
            (carB.evSpecs?.efficiency || "-").trim(),
          element: (
            <TextSpecRow
              key="evEfficiency"
              label="Efficiency"
              valA={carA.evSpecs?.efficiency || "-"}
              valB={carB.evSpecs?.efficiency || "-"}
            />
          ),
        },
      ]
    : [];

  const allRowsCount = powertrainRows.length + dimensionsRows.length + evRows.length;
  const visiblePowertrain = differencesOnly
    ? powertrainRows.filter((r) => !r.isSame)
    : powertrainRows;
  const visibleDimensions = differencesOnly
    ? dimensionsRows.filter((r) => !r.isSame)
    : dimensionsRows;
  const visibleEV = differencesOnly ? evRows.filter((r) => !r.isSame) : evRows;

  const diffRowsCount =
    powertrainRows.filter((r) => !r.isSame).length +
    dimensionsRows.filter((r) => !r.isSame).length +
    evRows.filter((r) => !r.isSame).length;
  const hiddenCount = allRowsCount - diffRowsCount;

  const totalBarDenom = Math.max(scorecard.totalScored, 1);
  const pctA = (scorecard.countA / totalBarDenom) * 100;
  const pctTie = (scorecard.ties.length / totalBarDenom) * 100;
  const pctB = (scorecard.countB / totalBarDenom) * 100;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* === 1. 5-AXIS TELEMETRY RADAR & AUTOMATED MATCHUP SCORECARD === */}
      <section
        aria-label="Telemetry Radar and Category Win Scorecard"
        className="bg-surface/60 backdrop-blur-md border border-border-custom rounded-2xl p-4 sm:p-6 md:p-8 shadow-[0_8px_32px_rgba(0,0,0,0.2)] relative overflow-hidden"
      >
        <div
          className="pointer-events-none absolute -top-24 -left-24 w-64 h-64 rounded-full blur-3xl opacity-15"
          style={{ backgroundColor: CAR_A_COLOR }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -right-24 w-64 h-64 rounded-full blur-3xl opacity-15"
          style={{ backgroundColor: CAR_B_COLOR }}
          aria-hidden="true"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left: 5-Axis SVG Telemetry Radar */}
          <div className="lg:col-span-6 lg:pr-4 lg:border-r lg:border-border-custom/70">
            <TelemetryRadarChart carA={carA} carB={carB} pillars={radarPillars} />
          </div>

          {/* Right: Category Win Scorecard & Autovaly Telemetry Verdict */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-accent-cyan">
                  Category Win Scorecard
                </span>
                <span className="text-[10px] font-mono uppercase tracking-wider px-2.5 py-1 rounded-full bg-background/80 border border-border-custom text-text-muted">
                  {scorecard.totalScored} Metrics Scored
                </span>
              </div>

              {/* Headline Tally Banner */}
              <div className="rounded-xl bg-background/75 border border-border-custom p-4 mb-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="font-heading font-black text-xl sm:text-2xl text-text-light tracking-tight">
                    {scorecard.headline}
                  </h3>
                  {scorecard.ties.length > 0 && (
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-surface border border-border-custom text-text-muted tabular-nums">
                      {scorecard.ties.length} {scorecard.ties.length === 1 ? "Tie" : "Ties"}
                    </span>
                  )}
                </div>

                {/* Big Numeric Tally + Split Bar */}
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 mb-3">
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-text-muted truncate">
                      {carA.make} {carA.model}
                    </span>
                    <span className="font-heading font-black text-3xl sm:text-4xl text-accent tabular-nums leading-none">
                      {scorecard.countA}
                    </span>
                  </div>

                  <span className="font-heading font-black text-xl text-text-muted/60">VS</span>

                  <div className="min-w-0 text-right">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-text-muted truncate">
                      {carB.make} {carB.model}
                    </span>
                    <span className="font-heading font-black text-3xl sm:text-4xl text-accent-cyan tabular-nums leading-none">
                      {scorecard.countB}
                    </span>
                  </div>
                </div>

                <div
                  className="w-full h-2.5 rounded-full bg-surface overflow-hidden flex gap-0.5"
                  aria-hidden="true"
                >
                  {pctA > 0 && (
                    <div
                      className="h-full bg-accent transition-all duration-700"
                      style={{ width: `${pctA}%` }}
                    />
                  )}
                  {pctTie > 0 && (
                    <div
                      className="h-full bg-text-muted/40 transition-all duration-700"
                      style={{ width: `${pctTie}%` }}
                    />
                  )}
                  {pctB > 0 && (
                    <div
                      className="h-full bg-accent-cyan transition-all duration-700"
                      style={{ width: `${pctB}%` }}
                    />
                  )}
                </div>
              </div>

              {/* Category Win Breakdown Chips */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-background/45 border border-accent/20 p-3">
                  <div className="flex items-center gap-1.5 mb-2">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: CAR_A_COLOR }}
                      aria-hidden="true"
                    />
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted truncate">
                      {carA.model} Edges ({scorecard.countA})
                    </span>
                  </div>
                  {scorecard.winsA.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {scorecard.winsA.map((cat) => (
                        <span
                          key={cat.id}
                          className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-accent/15 text-accent border border-accent/25"
                        >
                          {cat.label}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-text-muted italic">No outright category leads</span>
                  )}
                </div>

                <div className="rounded-xl bg-background/45 border border-accent-cyan/20 p-3">
                  <div className="flex items-center gap-1.5 mb-2">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: CAR_B_COLOR }}
                      aria-hidden="true"
                    />
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-text-muted truncate">
                      {carB.model} Edges ({scorecard.countB})
                    </span>
                  </div>
                  {scorecard.winsB.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {scorecard.winsB.map((cat) => (
                        <span
                          key={cat.id}
                          className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-accent-cyan/15 text-accent-cyan border border-accent-cyan/25"
                        >
                          {cat.label}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs text-text-muted italic">No outright category leads</span>
                  )}
                </div>
              </div>
            </div>

            {/* Dynamic 2-Sentence Autovaly Telemetry Verdict */}
            <div className="relative rounded-xl bg-background/80 border border-border-custom p-4 pl-5 overflow-hidden">
              <div
                className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-accent to-accent-cyan"
                aria-hidden="true"
              />
              <span className="block text-[10px] font-extrabold uppercase tracking-[0.2em] text-accent mb-1.5">
                Autovaly Telemetry Verdict
              </span>
              <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                {scorecard.verdict}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* === 2. INTERACTIVE MATRIX TOOLBAR & SPEC TABLE === */}
      <div className="bg-surface/40 backdrop-blur-sm border border-border-custom rounded-2xl overflow-clip shadow-[0_8px_32px_rgba(0,0,0,0.2)]">
        {/* Interactive Matrix Toolbar */}
        <div className="px-3.5 py-3 sm:px-5 md:px-6 border-b border-border-custom bg-surface/80 flex flex-wrap items-center justify-between gap-3">
          {/* Show All Specs vs Differences Only Toggle */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Filter specification rows"
              className="inline-flex items-center rounded-xl bg-background/80 border border-border-custom p-1"
            >
              <button
                type="button"
                aria-pressed={!differencesOnly}
                onClick={() => setDifferencesOnly(false)}
                className={clsx(
                  "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer touch-press",
                  !differencesOnly
                    ? "bg-accent text-white shadow-sm"
                    : "text-text-muted hover:text-text-light"
                )}
              >
                Show All Specs
                <span className="ml-1.5 text-[10px] opacity-80 tabular-nums">({allRowsCount})</span>
              </button>
              <button
                type="button"
                aria-pressed={differencesOnly}
                onClick={() => setDifferencesOnly(true)}
                className={clsx(
                  "px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer touch-press",
                  differencesOnly
                    ? "bg-accent text-white shadow-sm"
                    : "text-text-muted hover:text-text-light"
                )}
              >
                Differences Only
                <span className="ml-1.5 text-[10px] opacity-80 tabular-nums">({diffRowsCount})</span>
              </button>
            </div>

            {differencesOnly && hiddenCount > 0 && (
              <span className="hidden md:inline-block text-[11px] font-medium text-text-muted">
                Hiding {hiddenCount} matching {hiddenCount === 1 ? "spec" : "specs"}
              </span>
            )}
          </div>

          {/* Right Controls: Inline KM | MI Unit Switcher + 1-Tap Share Matchup */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={toggleUnits}
              aria-label={`Switch measurement units (current: ${units})`}
              title={
                isImperial
                  ? "Switch to Metric (km, km/h, kg, L)"
                  : "Switch to Imperial (mi, mph, lbs, cu ft)"
              }
              className="inline-flex items-center rounded-xl bg-background/80 border border-border-custom p-1 text-xs font-bold hover:border-accent/60 transition-colors cursor-pointer touch-press"
            >
              <span
                className={clsx(
                  "px-2.5 py-1 rounded-lg transition-all",
                  !isImperial ? "bg-accent text-white shadow-sm" : "text-text-muted"
                )}
              >
                KM
              </span>
              <span className="text-border-custom px-0.5 select-none" aria-hidden="true">
                |
              </span>
              <span
                className={clsx(
                  "px-2.5 py-1 rounded-lg transition-all",
                  isImperial ? "bg-accent text-white shadow-sm" : "text-text-muted"
                )}
              >
                MI
              </span>
            </button>

            <button
              type="button"
              onClick={handleShareMatchup}
              aria-live="polite"
              className={clsx(
                "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer touch-press",
                shareState !== "idle"
                  ? "bg-accent-cyan/15 border-accent-cyan text-accent-cyan shadow-sm"
                  : "bg-background/80 border-border-custom text-text-light hover:border-accent hover:bg-surface-hover"
              )}
            >
              {shareState === "copied" ? (
                <span>✓ Copied!</span>
              ) : shareState === "shared" ? (
                <span>✓ Shared!</span>
              ) : (
                <span>📤 Share Matchup</span>
              )}
            </button>
          </div>
        </div>

        {/* Sticky Header Row */}
        <div className="grid grid-cols-3 border-b-2 border-accent/30 bg-surface/95 backdrop-blur-lg sticky top-16 z-20 shadow-md">
          <div className="p-2.5 sm:p-4 md:p-5 flex flex-col items-center justify-center font-bold text-accent uppercase tracking-widest text-[10px] sm:text-xs text-center">
            <span>Spec Matrix</span>
            {differencesOnly && (
              <span className="mt-0.5 text-[9px] font-semibold tracking-wider text-accent-cyan">
                Diffs Only
              </span>
            )}
          </div>
          <div className="p-2.5 sm:p-4 md:p-5 text-center border-l border-border-custom break-words flex flex-col items-center justify-center">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-text-muted mb-0.5">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: CAR_A_COLOR }}
                aria-hidden="true"
              />
              {carA.make}
            </span>
            <span className="font-heading font-black text-sm sm:text-base md:text-2xl text-text-light leading-tight">
              {carA.model}
            </span>
          </div>
          <div className="p-2.5 sm:p-4 md:p-5 text-center border-l border-border-custom break-words flex flex-col items-center justify-center">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-text-muted mb-0.5">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: CAR_B_COLOR }}
                aria-hidden="true"
              />
              {carB.make}
            </span>
            <span className="font-heading font-black text-sm sm:text-base md:text-2xl text-text-light leading-tight">
              {carB.model}
            </span>
          </div>
        </div>

        <div className="flex flex-col">
          {/* Empty state if Differences Only hides all rows */}
          {differencesOnly &&
          visiblePowertrain.length === 0 &&
          visibleDimensions.length === 0 &&
          visibleEV.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm sm:text-base font-medium text-text-muted">
                Every listed specification matches between these two vehicles.
              </p>
              <button
                type="button"
                onClick={() => setDifferencesOnly(false)}
                className="px-4 py-2 rounded-xl bg-accent text-white text-xs font-bold uppercase tracking-wider cursor-pointer touch-press"
              >
                Show All Specs
              </button>
            </div>
          ) : (
            <>
              {/* === POWERTRAIN === */}
              {visiblePowertrain.length > 0 && (
                <>
                  <CategoryHeader title="Powertrain & Performance" />
                  {visiblePowertrain.map((row) => row.element)}
                </>
              )}

              {/* === DIMENSIONS & CAPACITY === */}
              {visibleDimensions.length > 0 && (
                <>
                  <CategoryHeader title="Dimensions & Capacity" />
                  {visibleDimensions.map((row) => row.element)}
                </>
              )}

              {/* === BATTERY MATRIX (IF EV) === */}
              {hasEVSpecs && visibleEV.length > 0 && (
                <>
                  <CategoryHeader title="Battery Matrix" />
                  {visibleEV.map((row) => row.element)}
                </>
              )}
            </>
          )}

          {/* Action Links */}
          <div className="grid grid-cols-3 bg-surface/90 backdrop-blur-md items-center border-t-2 border-accent/30 mt-2">
            <div className="p-2.5 sm:p-4 md:p-6 border-r border-border-custom h-full flex items-center justify-center">
              <span className="text-text-muted text-[10px] sm:text-xs uppercase tracking-widest font-bold text-center">
                Discover More
              </span>
            </div>
            <div className="p-2.5 sm:p-4 md:p-6 text-center">
              <Link
                href={`/vehicles/${carA.slug}`}
                className="inline-flex items-center justify-center gap-2 px-3 sm:px-6 py-2.5 sm:py-3 bg-accent/10 hover:bg-accent/20 text-accent font-bold rounded-xl transition-all border border-accent/30 hover:border-accent shadow-lg shadow-accent/10 hover:shadow-xl hover:shadow-accent/30 uppercase tracking-widest text-xs sm:text-sm"
              >
                View {carA.make}
              </Link>
            </div>
            <div className="p-2.5 sm:p-4 md:p-6 text-center border-l border-border-custom">
              <Link
                href={`/vehicles/${carB.slug}`}
                className="inline-flex items-center justify-center gap-2 px-3 sm:px-6 py-2.5 sm:py-3 bg-accent-cyan/10 hover:bg-accent-cyan/20 text-accent-cyan font-bold rounded-xl transition-all border border-accent-cyan/30 hover:border-accent-cyan shadow-lg shadow-accent-cyan/10 hover:shadow-xl hover:shadow-accent-cyan/30 uppercase tracking-widest text-xs sm:text-sm"
              >
                View {carB.make}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CompareSpecs({ comparison }: CompareSpecsProps) {
  const carA = comparison.carA.slug ? getVehicleBySlug(comparison.carA.slug) : null;
  const carB = comparison.carB.slug ? getVehicleBySlug(comparison.carB.slug) : null;

  if (!carA || !carB) return null;

  return <CompareSpecsContent carA={carA} carB={carB} />;
}
