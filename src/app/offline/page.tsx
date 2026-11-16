"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { m, AnimatePresence } from "framer-motion";
import { useGarage } from "@/lib/useGarage";
import { useRecentlyViewed } from "@/lib/useRecentlyViewed";
import { Vehicle } from "@/lib/types";
import Price from "@/components/ui/Price";

const QUICK_ROUTES = [
  { href: "/", label: "Home", description: "Headlines & spotlights", badge: "Hub" },
  { href: "/vehicles", label: "All Vehicles", description: "Specs & telemetry catalog", badge: "Catalog" },
  { href: "/evs", label: "EV Command", description: "Range & 800V charging", badge: "BEV" },
  { href: "/classics", label: "Classics", description: "Timeless icons & heritage", badge: "Retro" },
  { href: "/garage", label: "My Garage", description: "Dream fleet & compare", badge: "Saved" },
] as const;

interface OfflineVehicleCardProps {
  vehicle: Vehicle;
  inGarage: boolean;
  onToggleGarage: (vehicle: Vehicle) => void;
}

function OfflineVehicleCard({
  vehicle,
  inGarage,
  onToggleGarage,
}: OfflineVehicleCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article className="rounded-2xl border border-border-custom bg-surface overflow-hidden flex flex-col transition-transform duration-200 will-change-transform">
      <div
        className="relative h-40 w-full overflow-hidden flex items-end p-3"
        style={{
          background: `linear-gradient(135deg, ${vehicle.coverGradient.from}, ${vehicle.coverGradient.to})`,
        }}
      >
        {vehicle.coverImage && !imgFailed && (
          <Image
            src={vehicle.coverImage}
            alt={`${vehicle.make} ${vehicle.model}`}
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-cover opacity-85"
            onError={() => setImgFailed(true)}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />

        <div className="relative z-10 flex items-center justify-between w-full gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="px-2 py-0.5 rounded bg-black/75 backdrop-blur-md text-[10px] font-bold uppercase tracking-wider text-white">
              {vehicle.fuelType}
            </span>
            <span className="px-2 py-0.5 rounded bg-black/75 backdrop-blur-md text-[10px] font-bold uppercase tracking-wider text-white/90">
              {vehicle.year}
            </span>
            <span className="px-2 py-0.5 rounded bg-black/75 backdrop-blur-md text-[10px] font-bold uppercase tracking-wider text-accent-cyan">
              {vehicle.specs.drivetrain}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onToggleGarage(vehicle)}
            aria-label={inGarage ? `Remove ${vehicle.model} from My Garage` : `Save ${vehicle.model} to My Garage`}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition-colors cursor-pointer ${
              inGarage
                ? "bg-accent text-white"
                : "bg-black/75 text-white/90 hover:bg-accent"
            }`}
          >
            {inGarage ? "★ Saved" : "+ Garage"}
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-accent">
              {vehicle.make}
            </div>
            <h3 className="text-lg font-heading font-extrabold text-text-light truncate">
              {vehicle.model}
            </h3>
            <p className="text-xs text-text-muted truncate">{vehicle.trim}</p>
          </div>
          <div className="text-right shrink-0">
            <span className="block text-[10px] uppercase font-bold text-text-muted">MSRP</span>
            <Price
              eurAmount={vehicle.priceEur}
              usdAmount={vehicle.priceUsd}
              className="text-sm font-extrabold tabular-nums text-text-light"
            />
          </div>
        </div>

        {/* Core Performance Telemetry */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2 rounded-xl bg-background/70 border border-border-custom/60">
            <span className="block text-[10px] uppercase font-bold text-text-muted">Power</span>
            <span className="text-xs sm:text-sm font-extrabold tabular-nums text-text-light">
              {vehicle.specs.powerHp} HP
            </span>
          </div>
          <div className="p-2 rounded-xl bg-background/70 border border-border-custom/60">
            <span className="block text-[10px] uppercase font-bold text-text-muted">0–100 km/h</span>
            <span className="text-xs sm:text-sm font-extrabold tabular-nums text-accent-cyan">
              {vehicle.specs.acceleration060}s
            </span>
          </div>
          <div className="p-2 rounded-xl bg-background/70 border border-border-custom/60">
            <span className="block text-[10px] uppercase font-bold text-text-muted">Top Speed</span>
            <span className="text-xs sm:text-sm font-extrabold tabular-nums text-text-light">
              {vehicle.specs.topSpeedKmh} km/h
            </span>
          </div>
        </div>

        {/* Expandable Full Offline Specs */}
        <AnimatePresence initial={false}>
          {expanded && (
            <m.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="pt-3 border-t border-border-custom space-y-3 text-xs"
            >
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2 rounded-lg bg-background/50 border border-border-custom/50">
                  <span className="text-[10px] uppercase text-text-muted block">Torque</span>
                  <span className="font-bold text-text-light tabular-nums">
                    {vehicle.specs.torqueNm} Nm
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-background/50 border border-border-custom/50">
                  <span className="text-[10px] uppercase text-text-muted block">Curb Weight</span>
                  <span className="font-bold text-text-light tabular-nums">
                    {vehicle.specs.weightKg.toLocaleString()} kg
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-background/50 border border-border-custom/50">
                  <span className="text-[10px] uppercase text-text-muted block">Seats / Cargo</span>
                  <span className="font-bold text-text-light tabular-nums">
                    {vehicle.specs.seatingCapacity} Seats · {vehicle.specs.cargoLiters} L
                  </span>
                </div>
                <div className="p-2 rounded-lg bg-background/50 border border-border-custom/50">
                  <span className="text-[10px] uppercase text-text-muted block">Wheelbase</span>
                  <span className="font-bold text-text-light tabular-nums">
                    {vehicle.specs.wheelbaseMm} mm
                  </span>
                </div>
                <div className="col-span-2 p-2 rounded-lg bg-background/50 border border-border-custom/50">
                  <span className="text-[10px] uppercase text-text-muted block">
                    Dimensions (L × W × H)
                  </span>
                  <span className="font-bold text-text-light tabular-nums">
                    {vehicle.specs.lengthMm} × {vehicle.specs.widthMm} × {vehicle.specs.heightMm} mm
                  </span>
                </div>
              </div>

              {vehicle.evSpecs && (
                <div className="p-3 rounded-xl bg-accent-cyan/5 border border-accent-cyan/25 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-accent-cyan">
                    EV Battery &amp; Charging Telemetry
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                    <div className="text-text-muted">
                      Battery:{" "}
                      <span className="text-text-light font-bold tabular-nums">
                        {vehicle.evSpecs.batteryKwh} kWh
                      </span>
                    </div>
                    <div className="text-text-muted">
                      WLTP / EPA:{" "}
                      <span className="text-text-light font-bold tabular-nums">
                        {vehicle.evSpecs.rangeKm} km / {vehicle.evSpecs.rangeMiles} mi
                      </span>
                    </div>
                    <div className="text-text-muted">
                      Peak DC:{" "}
                      <span className="text-text-light font-bold tabular-nums">
                        {vehicle.evSpecs.chargingSpeedKw} kW
                      </span>
                    </div>
                    <div className="text-text-muted">
                      10–80%:{" "}
                      <span className="text-text-light font-bold tabular-nums">
                        {vehicle.evSpecs.chargingTime1080}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {vehicle.highlights.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted mb-1">
                    Cached Highlights
                  </div>
                  <ul className="space-y-1 text-[11px] text-text-secondary">
                    {vehicle.highlights.slice(0, 3).map((item) => (
                      <li key={item} className="flex items-start gap-1.5">
                        <span className="text-accent mt-0.5">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </m.div>
          )}
        </AnimatePresence>

        <div className="mt-auto pt-3 border-t border-border-custom/60 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="px-3 py-2 rounded-xl bg-background border border-border-custom hover:border-accent text-xs font-bold text-text-light transition-colors cursor-pointer"
          >
            {expanded ? "Hide Full Specs" : "Inspect Full Specs"}
          </button>

          <Link
            href={`/vehicles/${vehicle.slug}`}
            className="text-xs font-bold uppercase tracking-wider text-accent hover:underline"
          >
            Open Dossier →
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function OfflinePage() {
  const { garage, addToGarage, removeFromGarage, isInGarage } = useGarage();
  const { recentlyViewed } = useRecentlyViewed();

  const [mounted, setMounted] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [retryFeedback, setRetryFeedback] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : false);

    const handleOnline = () => {
      setIsOnline(true);
      setRetryFeedback(null);
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const handleReconnect = useCallback(() => {
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  }, []);

  const handleRetryConnection = useCallback(async () => {
    if (typeof window === "undefined") return;
    setIsChecking(true);
    setRetryFeedback(null);
    try {
      const response = await fetch("/manifest.webmanifest", {
        method: "HEAD",
        cache: "no-store",
      });
      if (response.ok) {
        setIsOnline(true);
        window.location.reload();
        return;
      }
      setIsOnline(false);
      setRetryFeedback("Server unreachable right now — your offline garage remains available below.");
    } catch {
      setIsOnline(false);
      setRetryFeedback("Still offline — cached Garage and Recently Viewed specs remain ready.");
    } finally {
      setIsChecking(false);
    }
  }, []);

  const handleToggleGarage = useCallback(
    (vehicle: Vehicle) => {
      if (isInGarage(vehicle.id)) {
        removeFromGarage(vehicle.id);
      } else {
        addToGarage(vehicle);
      }
    },
    [addToGarage, isInGarage, removeFromGarage]
  );

  return (
    <main id="main-content" className="min-h-screen bg-background text-text-light py-10 lg:py-16">
      <div className="container mx-auto px-4 md:px-6 max-w-6xl space-y-10">
        {/* Live Connection Banner */}
        <section
          aria-live="polite"
          className={`rounded-2xl border p-5 sm:p-6 transition-colors ${
            mounted && isOnline
              ? "bg-emerald-500/10 border-emerald-500/40"
              : "bg-surface border-border-custom"
          }`}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-block w-2.5 h-2.5 rounded-full ${
                    mounted && isOnline ? "bg-emerald-400 animate-pulse" : "bg-accent"
                  }`}
                />
                <span className="text-xs font-bold uppercase tracking-widest text-text-muted">
                  {mounted
                    ? isOnline
                      ? "Network Connection Restored"
                      : "Offline Mode · Local Telemetry Active"
                    : "Checking Network Status"}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-heading font-extrabold tracking-tight text-text-light">
                {mounted && isOnline
                  ? "You Are Back Online"
                  : "Autovaly Offline Garage & Spec Hub"}
              </h1>
              <p className="text-xs sm:text-sm text-text-muted max-w-2xl">
                {mounted && isOnline
                  ? "Internet access is available again. Reload to resume live automotive news, road tests, and catalog updates."
                  : "You appear to be in Airplane Mode or without cellular data. Browse your cached My Garage fleet and recently inspected vehicle specs below."}
              </p>
              {retryFeedback && (
                <p className="text-xs font-medium text-accent-gold pt-1">{retryFeedback}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {mounted && isOnline ? (
                <button
                  type="button"
                  onClick={handleReconnect}
                  className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-heading font-bold text-xs uppercase tracking-wider shadow-lg transition-all touch-press active:scale-95 cursor-pointer"
                >
                  Reconnect &amp; Reload
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRetryConnection}
                  disabled={isChecking}
                  className="px-5 py-3 rounded-xl bg-accent hover:bg-accent/90 disabled:opacity-60 text-white font-heading font-bold text-xs uppercase tracking-wider shadow-lg shadow-accent/25 transition-all touch-press active:scale-95 cursor-pointer"
                >
                  {isChecking ? "Checking..." : "Retry Connection"}
                </button>
              )}
              <Link
                href="/"
                className="px-4 py-3 rounded-xl bg-background border border-border-custom hover:border-accent text-xs font-bold uppercase tracking-wider text-text-light transition-colors"
              >
                Home
              </Link>
            </div>
          </div>
        </section>

        {/* Primary Route Quick Links */}
        <section aria-labelledby="offline-routes-heading">
          <div className="flex items-center justify-between mb-4">
            <h2
              id="offline-routes-heading"
              className="text-lg sm:text-xl font-heading font-extrabold uppercase tracking-wider text-text-light"
            >
              Quick Destinations
            </h2>
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
              Cached &amp; Primary Routes
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {QUICK_ROUTES.map((route) => (
              <Link
                key={route.href}
                href={route.href}
                className="group p-4 rounded-2xl bg-surface border border-border-custom hover:border-accent transition-all flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-heading font-bold text-base text-text-light group-hover:text-accent transition-colors">
                    {route.label}
                  </span>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-background border border-border-custom text-text-muted">
                    {route.badge}
                  </span>
                </div>
                <span className="text-xs text-text-muted">{route.description}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Saved My Garage Vehicles */}
        <section aria-labelledby="offline-garage-heading">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5 pb-3 border-b border-border-custom">
            <div>
              <h2
                id="offline-garage-heading"
                className="text-xl sm:text-2xl font-heading font-extrabold uppercase tracking-wider text-text-light"
              >
                My Garage ({mounted ? garage.length : 0})
              </h2>
              <p className="text-xs text-text-muted">
                Saved directly on your device — full performance specs work completely offline.
              </p>
            </div>
            <Link
              href="/garage"
              className="text-xs font-bold uppercase tracking-wider text-accent hover:underline"
            >
              Open Full Garage →
            </Link>
          </div>

          {!mounted ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-72 rounded-2xl bg-surface border border-border-custom animate-pulse"
                />
              ))}
            </div>
          ) : garage.length === 0 ? (
            <div className="rounded-2xl border border-border-custom bg-surface/60 p-8 text-center">
              <p className="text-sm font-bold text-text-light mb-1">
                No Vehicles Saved in My Garage Yet
              </p>
              <p className="text-xs text-text-muted max-w-md mx-auto mb-4">
                Tap &ldquo;+ Garage&rdquo; on any car while online to store its complete horsepower, acceleration, EV charging, and dimension telemetry for offline viewing.
              </p>
              <Link
                href="/vehicles"
                className="inline-block px-5 py-2.5 rounded-xl bg-accent text-white text-xs font-bold uppercase tracking-wider hover:bg-accent/90 transition-colors"
              >
                Browse Vehicle Catalog
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {garage.map((vehicle) => (
                <OfflineVehicleCard
                  key={vehicle.id}
                  vehicle={vehicle}
                  inGarage={true}
                  onToggleGarage={handleToggleGarage}
                />
              ))}
            </div>
          )}
        </section>

        {/* Recently Viewed Vehicles */}
        <section aria-labelledby="offline-recent-heading">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5 pb-3 border-b border-border-custom">
            <div>
              <h2
                id="offline-recent-heading"
                className="text-xl sm:text-2xl font-heading font-extrabold uppercase tracking-wider text-text-light"
              >
                Recently Viewed ({mounted ? recentlyViewed.length : 0})
              </h2>
              <p className="text-xs text-text-muted">
                Your last inspected vehicles remain cached on-device for offline comparison.
              </p>
            </div>
            <Link
              href="/vehicles"
              className="text-xs font-bold uppercase tracking-wider text-accent hover:underline"
            >
              Vehicle Database →
            </Link>
          </div>

          {!mounted ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="h-72 rounded-2xl bg-surface border border-border-custom animate-pulse"
                />
              ))}
            </div>
          ) : recentlyViewed.length === 0 ? (
            <div className="rounded-2xl border border-border-custom bg-surface/60 p-8 text-center">
              <p className="text-sm font-bold text-text-light mb-1">
                No Recently Viewed Vehicles Cached Yet
              </p>
              <p className="text-xs text-text-muted max-w-md mx-auto">
                Opening any vehicle dossier caches its full telemetry locally so you can review specs even when disconnected.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {recentlyViewed.map((vehicle) => (
                <OfflineVehicleCard
                  key={vehicle.id}
                  vehicle={vehicle}
                  inGarage={isInGarage(vehicle.id)}
                  onToggleGarage={handleToggleGarage}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
