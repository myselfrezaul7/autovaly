"use client";

import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from "react";

export type UnitSystem = "metric" | "imperial";

export interface UnitsContextType {
  units: UnitSystem;
  toggleUnits: () => void;
  setUnits: (units: UnitSystem) => void;
  mounted: boolean;
  accelLabel: string;
  speedUnit: string;
  distanceUnit: string;
  weightUnit: string;
  volumeUnit: string;
  convertSpeed: (kmh: number) => number;
  convertDistance: (km: number, milesOverride?: number) => number;
  convertWeight: (kg: number) => number;
  convertVolume: (liters: number) => number;
  formatSpeed: (kmh: number) => string;
  formatDistance: (km: number, milesOverride?: number) => string;
  formatWeight: (kg: number) => string;
  formatVolume: (liters: number) => string;
}

const STORAGE_KEY = "autovaly_units";

// Module-level cached formatters to prevent garbage collection in render loops
const intFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

const volumeFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
});

const UnitsContext = createContext<UnitsContextType | undefined>(undefined);

export function UnitsProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const [units, setUnitsState] = useState<UnitSystem>("metric");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === "metric" || stored === "imperial") {
        setUnitsState(stored);
      }
    } catch {
      // ignore localStorage error
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        if (e.newValue === "metric" || e.newValue === "imperial") {
          setUnitsState(e.newValue);
        } else if (e.newValue === null) {
          setUnitsState("metric");
        }
      } else if (e.key === null) {
        setUnitsState("metric");
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const setUnits = useCallback((newUnits: UnitSystem) => {
    setUnitsState(newUnits);
    try {
      localStorage.setItem(STORAGE_KEY, newUnits);
    } catch {
      // ignore localStorage error
    }
  }, []);

  const toggleUnits = useCallback(() => {
    setUnitsState((prev) => {
      const next: UnitSystem = prev === "metric" ? "imperial" : "metric";
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore localStorage error
      }
      return next;
    });
  }, []);

  const isImperial = units === "imperial";

  const accelLabel = isImperial ? "0-60 mph" : "0-100 km/h";
  const speedUnit = isImperial ? "mph" : "km/h";
  const distanceUnit = isImperial ? "mi" : "km";
  const weightUnit = isImperial ? "lbs" : "kg";
  const volumeUnit = isImperial ? "cu ft" : "L";

  const convertSpeed = useCallback(
    (kmh: number) => (isImperial ? Math.round(kmh * 0.621371) : kmh),
    [isImperial]
  );

  const convertDistance = useCallback(
    (km: number, milesOverride?: number) =>
      isImperial
        ? milesOverride !== undefined && milesOverride > 0
          ? milesOverride
          : Math.round(km * 0.621371)
        : km,
    [isImperial]
  );

  const convertWeight = useCallback(
    (kg: number) => (isImperial ? Math.round(kg * 2.20462) : kg),
    [isImperial]
  );

  const convertVolume = useCallback(
    (liters: number) => (isImperial ? Number((liters * 0.0353147).toFixed(1)) : liters),
    [isImperial]
  );

  const formatSpeed = useCallback(
    (kmh: number) => `${intFormatter.format(convertSpeed(kmh))} ${speedUnit}`,
    [convertSpeed, speedUnit]
  );

  const formatDistance = useCallback(
    (km: number, milesOverride?: number) =>
      `${intFormatter.format(convertDistance(km, milesOverride))} ${distanceUnit}`,
    [convertDistance, distanceUnit]
  );

  const formatWeight = useCallback(
    (kg: number) => `${intFormatter.format(convertWeight(kg))} ${weightUnit}`,
    [convertWeight, weightUnit]
  );

  const formatVolume = useCallback(
    (liters: number) => `${volumeFormatter.format(convertVolume(liters))} ${volumeUnit}`,
    [convertVolume, volumeUnit]
  );

  const contextValue = useMemo<UnitsContextType>(
    () => ({
      units,
      toggleUnits,
      setUnits,
      mounted,
      accelLabel,
      speedUnit,
      distanceUnit,
      weightUnit,
      volumeUnit,
      convertSpeed,
      convertDistance,
      convertWeight,
      convertVolume,
      formatSpeed,
      formatDistance,
      formatWeight,
      formatVolume,
    }),
    [
      units,
      toggleUnits,
      setUnits,
      mounted,
      accelLabel,
      speedUnit,
      distanceUnit,
      weightUnit,
      volumeUnit,
      convertSpeed,
      convertDistance,
      convertWeight,
      convertVolume,
      formatSpeed,
      formatDistance,
      formatWeight,
      formatVolume,
    ]
  );

  return <UnitsContext.Provider value={contextValue}>{children}</UnitsContext.Provider>;
}

export function useUnits(): UnitsContextType {
  const context = useContext(UnitsContext);
  if (context === undefined) {
    throw new Error("useUnits must be used within a UnitsProvider");
  }
  return context;
}
