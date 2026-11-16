"use client";

import { useState, useEffect, useCallback } from "react";
import { useGarage } from "@/lib/useGarage";
import { useTheme } from "@/lib/theme-context";
import { useCurrency } from "@/lib/currency-context";
import type { Vehicle } from "@/lib/types";

interface CookieConsentState {
  essential?: boolean;
  analytics?: boolean;
  marketing?: boolean;
}

interface LocalStorageSnapshot {
  savedArticles: string[];
  recentVehicles: Vehicle[];
  storedTheme: string | null;
  storedCurrency: string | null;
  cookieConsent: CookieConsentState | null;
  newsletterSubscribed: boolean;
}

const STORAGE_KEYS = {
  garage: "autovaly_garage",
  savedArticles: "autovaly_saved_articles",
  recentVehicles: "autovaly_recent_vehicles",
  theme: "theme",
  currency: "currency",
  cookieConsent: "autovaly_cookie_consent_v1",
  newsletter: "autovaly_newsletter_subscribed",
  domainSaleDismissedUntil: "autovaly_domain_sale_dismissed_until",
  domainSaleSessionDismissed: "autovaly_domain_sale_dismissed",
} as const;

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function readLocalStorageSnapshot(): LocalStorageSnapshot {
  if (typeof window === "undefined") {
    return {
      savedArticles: [],
      recentVehicles: [],
      storedTheme: null,
      storedCurrency: null,
      cookieConsent: null,
      newsletterSubscribed: false,
    };
  }

  let savedArticles: string[] = [];
  let recentVehicles: Vehicle[] = [];
  let storedTheme: string | null = null;
  let storedCurrency: string | null = null;
  let cookieConsent: CookieConsentState | null = null;
  let newsletterSubscribed = false;

  try {
    const parsedArticles = safeParseJson<unknown>(
      localStorage.getItem(STORAGE_KEYS.savedArticles),
      []
    );
    if (Array.isArray(parsedArticles)) {
      savedArticles = parsedArticles.filter((id): id is string => typeof id === "string");
    }

    const parsedRecent = safeParseJson<unknown>(
      localStorage.getItem(STORAGE_KEYS.recentVehicles),
      []
    );
    if (Array.isArray(parsedRecent)) {
      recentVehicles = parsedRecent as Vehicle[];
    }

    storedTheme = localStorage.getItem(STORAGE_KEYS.theme);
    storedCurrency = localStorage.getItem(STORAGE_KEYS.currency);

    const parsedCookie = safeParseJson<CookieConsentState | null>(
      localStorage.getItem(STORAGE_KEYS.cookieConsent),
      null
    );
    cookieConsent = parsedCookie && typeof parsedCookie === "object" ? parsedCookie : null;
    newsletterSubscribed = localStorage.getItem(STORAGE_KEYS.newsletter) === "true";
  } catch {
    // Storage access unavailable
  }

  return {
    savedArticles,
    recentVehicles,
    storedTheme,
    storedCurrency,
    cookieConsent,
    newsletterSubscribed,
  };
}

function formatCookieConsentSummary(consent: CookieConsentState | null): string {
  if (!consent) return "Not Set";
  if (consent.analytics && consent.marketing) return "All Accepted";
  if (!consent.analytics && !consent.marketing) return "Essential Only";
  return consent.analytics ? "Analytics On" : "Custom";
}

export default function DataControlsWidget() {
  const { garage, garageCount, clearGarage } = useGarage();
  const { theme } = useTheme();
  const { currency } = useCurrency();

  const [mounted, setMounted] = useState(false);
  const [snapshot, setSnapshot] = useState<LocalStorageSnapshot>(() => ({
    savedArticles: [],
    recentVehicles: [],
    storedTheme: null,
    storedCurrency: null,
    cookieConsent: null,
    newsletterSubscribed: false,
  }));
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusKind, setStatusKind] = useState<"export" | "delete" | null>(null);

  const refreshSnapshot = useCallback(() => {
    setSnapshot(readLocalStorageSnapshot());
  }, []);

  useEffect(() => {
    setMounted(true);
    refreshSnapshot();

    const handleStorage = () => refreshSnapshot();
    const handleFocus = () => refreshSnapshot();
    let clickTimer: ReturnType<typeof setTimeout> | null = null;
    const handleDocumentClick = () => {
      if (clickTimer) clearTimeout(clickTimer);
      clickTimer = setTimeout(refreshSnapshot, 80);
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("click", handleDocumentClick);

    return () => {
      if (clickTimer) clearTimeout(clickTimer);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("click", handleDocumentClick);
    };
  }, [refreshSnapshot]);

  const handleExportData = useCallback(() => {
    if (typeof window === "undefined") return;

    const latest = readLocalStorageSnapshot();
    let garageExport = garage;
    let domainDismissedUntil: string | null = null;
    let domainSessionDismissed: string | null = null;

    try {
      const rawGarage = safeParseJson<unknown>(
        localStorage.getItem(STORAGE_KEYS.garage),
        garage
      );
      if (Array.isArray(rawGarage)) {
        garageExport = rawGarage as Vehicle[];
      }
      domainDismissedUntil = localStorage.getItem(STORAGE_KEYS.domainSaleDismissedUntil);
    } catch {
      // ignore localStorage read errors
    }

    try {
      domainSessionDismissed = sessionStorage.getItem(STORAGE_KEYS.domainSaleSessionDismissed);
    } catch {
      // ignore sessionStorage read errors
    }

    const payload = {
      app: "Autovaly",
      packageId: "com.autovaly.twa",
      exportedAt: new Date().toISOString(),
      dataSafety: {
        storageLocation: "on-device-only",
        accountRequired: false,
        thirdPartyAdSale: false,
      },
      collections: {
        myGarage: garageExport,
        savedArticles: latest.savedArticles,
        recentlyViewed: latest.recentVehicles,
      },
      preferences: {
        theme: latest.storedTheme ?? theme,
        currency: latest.storedCurrency ?? currency,
        cookieConsent: latest.cookieConsent,
        newsletterSubscribed: latest.newsletterSubscribed,
        domainSaleDismissedUntil: domainDismissedUntil,
        domainSaleSessionDismissed: domainSessionDismissed,
      },
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "autovaly-user-data.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    setStatusKind("export");
    setStatusMessage(
      `Exported autovaly-user-data.json (${garageExport.length} garage vehicles, ${latest.savedArticles.length} saved articles, ${latest.recentVehicles.length} recently viewed).`
    );
  }, [currency, garage, theme]);

  const handleDeleteAllData = useCallback(() => {
    clearGarage();

    if (typeof window !== "undefined") {
      try {
        const explicitLocalKeys = [
          STORAGE_KEYS.garage,
          STORAGE_KEYS.savedArticles,
          STORAGE_KEYS.recentVehicles,
          STORAGE_KEYS.theme,
          STORAGE_KEYS.currency,
          STORAGE_KEYS.cookieConsent,
          STORAGE_KEYS.newsletter,
          STORAGE_KEYS.domainSaleDismissedUntil,
        ];
        for (const key of explicitLocalKeys) {
          localStorage.removeItem(key);
        }
        for (const key of Object.keys(localStorage)) {
          if (key.startsWith("autovaly_")) {
            localStorage.removeItem(key);
          }
        }
      } catch {
        // ignore localStorage errors
      }

      try {
        sessionStorage.removeItem(STORAGE_KEYS.domainSaleSessionDismissed);
        for (const key of Object.keys(sessionStorage)) {
          if (key.startsWith("autovaly_")) {
            sessionStorage.removeItem(key);
          }
        }
      } catch {
        // ignore sessionStorage errors
      }
    }

    setSnapshot({
      savedArticles: [],
      recentVehicles: [],
      storedTheme: null,
      storedCurrency: null,
      cookieConsent: null,
      newsletterSubscribed: false,
    });
    setConfirmingDelete(false);
    setStatusKind("delete");
    setStatusMessage(
      "All Autovaly local data, saved collections, and device preferences have been permanently erased from this device."
    );
  }, [clearGarage]);

  const storageMetrics = [
    {
      label: "My Garage",
      keyName: STORAGE_KEYS.garage,
      value: mounted ? `${garageCount} ${garageCount === 1 ? "vehicle" : "vehicles"}` : "—",
    },
    {
      label: "Saved Articles",
      keyName: STORAGE_KEYS.savedArticles,
      value: mounted
        ? `${snapshot.savedArticles.length} ${
            snapshot.savedArticles.length === 1 ? "article" : "articles"
          }`
        : "—",
    },
    {
      label: "Recently Viewed",
      keyName: STORAGE_KEYS.recentVehicles,
      value: mounted
        ? `${snapshot.recentVehicles.length} ${
            snapshot.recentVehicles.length === 1 ? "vehicle" : "vehicles"
          }`
        : "—",
    },
    {
      label: "Theme",
      keyName: STORAGE_KEYS.theme,
      value: mounted
        ? snapshot.storedTheme
          ? snapshot.storedTheme === "light"
            ? "Light"
            : "Dark"
          : `Default (${theme === "light" ? "Light" : "Dark"})`
        : "—",
    },
    {
      label: "Currency",
      keyName: STORAGE_KEYS.currency,
      value: mounted
        ? snapshot.storedCurrency === "USD" || snapshot.storedCurrency === "EUR"
          ? snapshot.storedCurrency
          : `Default (${currency})`
        : "—",
    },
    {
      label: "Cookie Consent",
      keyName: STORAGE_KEYS.cookieConsent,
      value: mounted ? formatCookieConsentSummary(snapshot.cookieConsent) : "—",
    },
  ];

  return (
    <section
      aria-labelledby="app-data-safety-heading"
      className="p-6 sm:p-8 rounded-2xl bg-surface border border-border-custom mb-12 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-accent-cyan bg-accent-cyan/10 px-2.5 py-1 rounded border border-accent-cyan/25 inline-block mb-2.5">
            Play Store Data Safety &amp; Portability
          </span>
          <h2
            id="app-data-safety-heading"
            className="font-heading font-extrabold text-xl sm:text-2xl text-text-light"
          >
            App Data Safety &amp; Privacy Controls
          </h2>
          <p className="text-xs sm:text-sm text-text-muted mt-1 max-w-2xl leading-relaxed">
            Autovaly stores your garage, reading list, recently viewed specs, and app preferences strictly on your device—never sold or tied to a mandatory user account. Inspect, export, or erase all local app data anytime.
          </p>
        </div>
      </div>

      {/* Live Storage Telemetry Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {storageMetrics.map((metric) => (
          <div
            key={metric.keyName}
            className="p-3.5 rounded-xl bg-background/70 border border-border-custom/80 flex flex-col justify-between gap-1"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-text-muted">
              {metric.label}
            </div>
            <div className="text-sm sm:text-base font-heading font-bold text-text-light tabular-nums">
              {metric.value}
            </div>
            <div className="text-[10px] font-mono text-text-muted/80 truncate">
              {metric.keyName}
            </div>
          </div>
        ))}
      </div>

      {/* Action Buttons: Export & 2-Step Permanent Erase */}
      <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-border-custom/70">
        <button
          type="button"
          onClick={handleExportData}
          className="px-5 py-2.5 rounded-xl bg-background border border-border-custom hover:border-accent-cyan text-text-light font-heading font-bold uppercase tracking-wider text-xs transition-all touch-press active:scale-95 cursor-pointer"
        >
          Export My Data (JSON)
        </button>

        {!confirmingDelete ? (
          <button
            type="button"
            onClick={() => {
              setConfirmingDelete(true);
              setStatusMessage(null);
              setStatusKind(null);
            }}
            className="px-5 py-2.5 rounded-xl bg-accent/10 border border-accent/40 hover:bg-accent hover:text-white text-accent font-heading font-bold uppercase tracking-wider text-xs transition-all touch-press active:scale-95 cursor-pointer"
          >
            Delete All Local Data
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDeleteAllData}
              className="px-5 py-2.5 rounded-xl bg-accent hover:bg-accent/90 text-white font-heading font-bold uppercase tracking-wider text-xs shadow-lg shadow-accent/25 transition-all touch-press active:scale-95 cursor-pointer"
            >
              Confirm Permanent Erase
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              className="px-4 py-2.5 rounded-xl bg-background border border-border-custom hover:border-text-muted text-text-muted hover:text-text-light font-heading font-bold uppercase tracking-wider text-xs transition-all cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {/* Confirmation Status Banner */}
      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`p-4 rounded-xl border text-xs sm:text-sm font-medium flex items-start gap-2.5 ${
            statusKind === "delete"
              ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
              : "bg-accent-cyan/10 border-accent-cyan/35 text-text-light"
          }`}
        >
          <span aria-hidden="true" className="font-bold">
            ✓
          </span>
          <span>{statusMessage}</span>
        </div>
      )}
    </section>
  );
}
