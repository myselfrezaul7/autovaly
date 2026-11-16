"use client";

import { useState, useEffect, useCallback } from "react";
import { m, AnimatePresence } from "framer-motion";
import { submitDomainOffer } from "@/app/actions/domain-offer";

const STORAGE_KEY = "autovaly_domain_sale_dismissed";
const COOLDOWN_KEY = "autovaly_domain_sale_dismissed_until";
const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
const PRESET_OFFERS = ["$5,000", "$10,000", "$25,000", "$50,000+"];
const OFFICIAL_EMAIL = "info@autovaly.com";

export default function DomainSaleModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [offerAmount, setOfferAmount] = useState("$10,000");
  const [showOptional, setShowOptional] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [copied, setCopied] = useState(false);

  const handleOpenModal = useCallback(() => {
    setStatus((prev) => (prev === "success" ? "idle" : prev));
    setErrorMessage("");
    setIsOpen(true);
  }, []);

  // Auto-open after 1800ms on first mount unless suppressed or within cooldown
  useEffect(() => {
    if (typeof window === "undefined") return;

    // Do not auto-popup during automated test suites (Playwright/Puppeteer/Selenium)
    if (typeof navigator !== "undefined" && navigator.webdriver) {
      return;
    }

    // Do not auto-popup inside installed PWA or Android TWA standalone mode
    if (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)").matches
    ) {
      return;
    }
    if (
      typeof document !== "undefined" &&
      document.referrer.includes("android-app://")
    ) {
      return;
    }

    // Respect session dismissal and 7-day localStorage cooldown
    try {
      const dismissed = sessionStorage.getItem(STORAGE_KEY);
      if (dismissed === "true") return;

      const dismissedUntil = localStorage.getItem(COOLDOWN_KEY);
      if (dismissedUntil) {
        const untilTs = Number(dismissedUntil);
        if (!Number.isNaN(untilTs) && untilTs > Date.now()) {
          return;
        }
      }
    } catch {
      // storage unavailable
    }

    const timer = setTimeout(() => {
      setIsOpen(true);
    }, 1800);

    return () => clearTimeout(timer);
  }, []);

  // Listen for custom trigger event
  useEffect(() => {
    const handleOpen = () => handleOpenModal();
    window.addEventListener("open-domain-sale-modal", handleOpen);
    return () => window.removeEventListener("open-domain-sale-modal", handleOpen);
  }, [handleOpenModal]);

  // Dismiss callback with session + 7-day persistent cooldown
  const handleDismiss = useCallback(() => {
    setIsOpen(false);
    try {
      sessionStorage.setItem(STORAGE_KEY, "true");
      localStorage.setItem(COOLDOWN_KEY, String(Date.now() + COOLDOWN_MS));
    } catch {
      // ignore storage access errors
    }
  }, []);

  // Escape key handler & body overflow lock
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        handleDismiss();
      }
    };

    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, handleDismiss]);

  // Copy email to clipboard
  const handleCopyEmail = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(OFFICIAL_EMAIL);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = OFFICIAL_EMAIL;
        textArea.style.position = "fixed";
        textArea.style.left = "-999999px";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand("copy");
        textArea.remove();
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    }
  };

  // Form submission handler
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatus("loading");
    setErrorMessage("");

    const form = e.currentTarget;
    const formData = new FormData(form);

    // Guarantee offerAmount is populated
    if (!formData.get("offerAmount")) {
      formData.set("offerAmount", offerAmount);
    }

    const emailValue = (formData.get("email") as string) || "";

    try {
      const result = await submitDomainOffer(formData);
      if (!result.success) {
        setStatus("error");
        setErrorMessage(result.error || "Unable to submit your proposal. Please try again.");
        return;
      }

      if ("web3Payload" in result && result.web3Payload) {
        const response = await fetch("https://api.web3forms.com/submit", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(result.web3Payload),
        });

        const data = await response.json();
        if (!response.ok || !data.success) {
          setStatus("error");
          setErrorMessage(
            data.message || "Unable to submit your proposal. Please try again or use direct email."
          );
          return;
        }
      }

      setSubmittedEmail(emailValue);
      setStatus("success");
    } catch (err: unknown) {
      setStatus("error");
      setErrorMessage(
        err instanceof Error ? err.message : "Network error. Please try again or use direct email."
      );
    }
  };

  const mailtoUrl = `mailto:${OFFICIAL_EMAIL}?subject=Inquiry:%20Acquisition%20of%20Autovaly.com&body=Hello%20Autovaly%20Team,%0A%0AI%20am%20interested%20in%20acquiring%20Autovaly.com%20and%20its%20platform.%0A%0AOffer%20Amount:%20${encodeURIComponent(
    offerAmount
  )}%0AProposed%20Terms:%20`;

  return (
    <>
      {/* Floating Pill Trigger: Rendered when modal is closed */}
      <AnimatePresence>
        {!isOpen && (
          <m.button
            key="domain-sale-pill"
            type="button"
            onClick={handleOpenModal}
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            transition={{ duration: 0.25 }}
            aria-label="Open domain and platform sale acquisition modal"
            className="fixed bottom-[72px] lg:bottom-6 left-3 lg:left-6 z-30 flex items-center gap-1.5 sm:gap-2 px-3 py-2 sm:px-3.5 rounded-full bg-surface/90 dark:bg-black/85 backdrop-blur-xl border border-accent-gold/40 shadow-xl hover:border-accent-gold hover:scale-105 transition-all cursor-pointer text-[11px] sm:text-xs font-heading font-bold uppercase tracking-wider text-text-light group"
          >
            <span className="w-2 h-2 rounded-full bg-accent-gold animate-pulse group-hover:scale-125 transition-transform shrink-0" />
            <span className="truncate sm:hidden">For Sale • Make Offer</span>
            <span className="hidden sm:inline">Domain & Site For Sale • Make Offer</span>
          </m.button>
        )}
      </AnimatePresence>

      {/* Domain Acquisition Modal (Bottom-Sheet on Mobile, Centered Card on >=sm) */}
      <AnimatePresence>
        {isOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
            onClick={handleDismiss}
          >
            <m.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="domain-sale-title"
              initial={{ opacity: 0, y: 32, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 32, scale: 0.98 }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full rounded-t-3xl sm:rounded-3xl border border-b-0 sm:border-b border-accent/30 dark:border-white/15 bg-surface/95 dark:bg-[#121318]/95 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 sm:max-w-md max-h-[90dvh] overflow-y-auto shadow-[0_25px_60px_rgba(0,0,0,0.7)] text-text-light"
            >
              {/* Clipped ambient gradient flares */}
              <div
                aria-hidden="true"
                className="absolute inset-0 overflow-hidden rounded-t-3xl sm:rounded-3xl pointer-events-none"
              >
                <div className="absolute -top-24 -right-24 w-48 h-48 bg-accent-gold/15 dark:bg-accent-gold/10 rounded-full blur-3xl" />
                <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-accent/15 dark:bg-accent/10 rounded-full blur-3xl" />
              </div>

              {/* Mobile Drag-Handle Bar */}
              <div
                aria-hidden="true"
                className="w-10 h-1 rounded-full bg-border-custom mx-auto mb-3 sm:hidden"
              />

              {/* Close Button */}
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Close modal"
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-background/80 dark:bg-white/5 border border-border-custom hover:bg-border-custom/50 flex items-center justify-center transition-all cursor-pointer text-text-muted hover:text-text-light"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-4 h-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>

              {/* Top Badge with Pulsing Live Amber Dot */}
              <div className="relative inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-heading font-bold uppercase tracking-widest bg-accent-gold/15 text-accent-gold border border-accent-gold/30 mb-2.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent-gold opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-accent-gold" />
                </span>
                <span>Official Asset Sale</span>
              </div>

              {/* Title & Subtitle */}
              <h2
                id="domain-sale-title"
                className="relative font-heading text-xl sm:text-2xl font-bold uppercase tracking-wider text-text-light leading-tight pr-10 mb-1.5"
              >
                Acquire Autovaly.com
              </h2>
              <p className="relative text-xs sm:text-sm text-text-muted leading-relaxed mb-3">
                Premium exact-match automotive domain &amp; production 120Hz Next.js PWA platform.
              </p>

              {/* Single Compact Stats Pill Strip */}
              <div className="relative flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-1.5 rounded-xl bg-background/80 dark:bg-white/5 border border-border-custom text-[11px] text-text-secondary mb-4">
                <span className="font-semibold text-text-light">autovaly.com</span>
                <span aria-hidden="true" className="text-text-muted">•</span>
                <span>96 Vehicles</span>
                <span aria-hidden="true" className="text-text-muted">•</span>
                <span>65+ Reviews</span>
              </div>

              {/* Offer Form or Success Screen */}
              <div className="relative">
                {status === "success" ? (
                  <div className="text-center py-5 px-4 rounded-2xl bg-background/80 dark:bg-white/5 border border-border-custom">
                    <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto mb-3 text-xl font-bold">
                      ✓
                    </div>
                    <h3 className="font-heading text-lg font-bold uppercase tracking-wider text-emerald-400 mb-1.5">
                      Offer Received!
                    </h3>
                    <p className="text-xs sm:text-sm text-text-secondary leading-relaxed mb-5">
                      Thank you. We have logged your proposal and will respond to{" "}
                      <strong className="text-text-light underline decoration-accent/50 underline-offset-2">
                        {submittedEmail || "your email"}
                      </strong>{" "}
                      within 24 hours.
                    </p>
                    <button
                      type="button"
                      onClick={handleDismiss}
                      className="px-6 py-2.5 bg-accent hover:bg-accent/90 text-white font-heading font-bold rounded-xl uppercase tracking-wider text-xs transition-all cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-3.5">
                    {/* Honeypot field for bot suppression */}
                    <input
                      type="text"
                      name="_hp_domain_offer"
                      tabIndex={-1}
                      autoComplete="off"
                      className="hidden"
                      aria-hidden="true"
                    />

                    {/* Quick Offer Presets */}
                    <div>
                      <span className="block text-[11px] font-heading font-bold uppercase tracking-wider text-text-muted mb-1.5">
                        Quick Offer Presets
                      </span>
                      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
                        {PRESET_OFFERS.map((preset) => {
                          const isSelected = offerAmount === preset;
                          return (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setOfferAmount(preset)}
                              className={`py-2 px-1 text-center rounded-xl font-heading text-xs font-bold uppercase tracking-wider border transition-all cursor-pointer touch-press ${
                                isSelected
                                  ? "bg-accent-gold/20 border-accent-gold text-accent-gold shadow-sm"
                                  : "bg-background/80 dark:bg-white/5 border-border-custom text-text-secondary hover:text-text-light hover:border-accent/40"
                              }`}
                            >
                              {preset}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Primary 2-Field Form */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="domain-offer-amount"
                          className="block text-[11px] font-heading font-bold uppercase tracking-wider text-text-muted mb-1"
                        >
                          Offer Amount ($ USD) *
                        </label>
                        <input
                          id="domain-offer-amount"
                          name="offerAmount"
                          type="text"
                          required
                          value={offerAmount}
                          onChange={(e) => setOfferAmount(e.target.value)}
                          placeholder="$10,000"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-background/80 dark:bg-white/5 border border-border-custom text-text-light font-bold text-sm sm:text-xs focus:outline-none focus:border-accent transition-colors"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="domain-offer-email"
                          className="block text-[11px] font-heading font-bold uppercase tracking-wider text-text-muted mb-1"
                        >
                          Email Address *
                        </label>
                        <input
                          id="domain-offer-email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          required
                          placeholder="investor@domain.com"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-background/80 dark:bg-white/5 border border-border-custom text-text-light placeholder:text-text-muted/60 text-sm sm:text-xs focus:outline-none focus:border-accent transition-colors"
                        />
                      </div>
                    </div>

                    {/* Progressive Disclosure Toggle for Optional Fields */}
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowOptional((prev) => !prev)}
                        aria-expanded={showOptional}
                        className="text-xs font-medium text-text-muted hover:text-text-light transition-colors flex items-center gap-1.5 cursor-pointer py-0.5"
                      >
                        <span>
                          {showOptional
                            ? "− Hide Name, Phone or Notes"
                            : "+ Add Name, Phone or Notes (Optional)"}
                        </span>
                      </button>

                      <AnimatePresence initial={false}>
                        {showOptional && (
                          <m.div
                            key="optional-fields"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden pt-3 space-y-3"
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label
                                  htmlFor="domain-offer-name"
                                  className="block text-[11px] font-heading font-bold uppercase tracking-wider text-text-muted mb-1"
                                >
                                  Name / Organization (Optional)
                                </label>
                                <input
                                  id="domain-offer-name"
                                  name="name"
                                  type="text"
                                  autoComplete="name"
                                  placeholder="e.g. Alex Morgan"
                                  className="w-full px-3.5 py-2.5 rounded-xl bg-background/80 dark:bg-white/5 border border-border-custom text-text-light placeholder:text-text-muted/60 text-sm sm:text-xs focus:outline-none focus:border-accent transition-colors"
                                />
                              </div>
                              <div>
                                <label
                                  htmlFor="domain-offer-phone"
                                  className="block text-[11px] font-heading font-bold uppercase tracking-wider text-text-muted mb-1"
                                >
                                  Phone / WhatsApp (Optional)
                                </label>
                                <input
                                  id="domain-offer-phone"
                                  name="phone"
                                  type="tel"
                                  autoComplete="tel"
                                  placeholder="+1 (555) 012-3456"
                                  className="w-full px-3.5 py-2.5 rounded-xl bg-background/80 dark:bg-white/5 border border-border-custom text-text-light placeholder:text-text-muted/60 text-sm sm:text-xs focus:outline-none focus:border-accent transition-colors"
                                />
                              </div>
                            </div>

                            <div>
                              <label
                                htmlFor="domain-offer-notes"
                                className="block text-[11px] font-heading font-bold uppercase tracking-wider text-text-muted mb-1"
                              >
                                Notes / Proposed Terms (Optional)
                              </label>
                              <textarea
                                id="domain-offer-notes"
                                name="message"
                                rows={2}
                                placeholder="Escrow preference, terms, or timeline..."
                                className="w-full px-3.5 py-2 rounded-xl bg-background/80 dark:bg-white/5 border border-border-custom text-text-light placeholder:text-text-muted/60 text-sm sm:text-xs focus:outline-none focus:border-accent transition-colors resize-none"
                              />
                            </div>
                          </m.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Error Banner */}
                    {status === "error" && errorMessage && (
                      <div
                        role="alert"
                        className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2"
                      >
                        <span aria-hidden="true" className="font-bold">⚠️</span>
                        <span>{errorMessage}</span>
                      </div>
                    )}

                    {/* Full-Width Primary Submit CTA */}
                    <button
                      type="submit"
                      disabled={status === "loading"}
                      className="w-full py-3 bg-accent hover:bg-accent/90 text-white font-heading font-bold rounded-xl uppercase tracking-wider text-sm shadow-lg shadow-accent/25 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 touch-press"
                    >
                      {status === "loading" ? (
                        <>
                          <svg
                            className="animate-spin -ml-1 mr-1 h-4 w-4 text-white"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                          >
                            <circle
                              className="opacity-25"
                              cx="12"
                              cy="12"
                              r="10"
                              stroke="currentColor"
                              strokeWidth="4"
                            />
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8v8H4z"
                            />
                          </svg>
                          <span>Submitting Proposal...</span>
                        </>
                      ) : (
                        <span>Submit Acquisition Offer</span>
                      )}
                    </button>
                  </form>
                )}
              </div>

              {/* Compact Inline Direct Contact Footer Strip */}
              <div className="relative mt-4 pt-3.5 border-t border-border-custom/70 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span aria-hidden="true" className="text-accent text-sm shrink-0">✉️</span>
                  <span className="font-mono text-xs text-text-light select-all truncate font-semibold">
                    {OFFICIAL_EMAIL}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="px-2.5 py-1.5 rounded-lg bg-background/80 dark:bg-white/10 hover:bg-border-custom/60 dark:hover:bg-white/20 border border-border-custom text-[11px] font-heading font-bold uppercase tracking-wider text-text-light transition-all cursor-pointer flex items-center gap-1"
                  >
                    {copied ? (
                      <span className="text-emerald-400">✓ Copied</span>
                    ) : (
                      <span>Copy</span>
                    )}
                  </button>
                  <a
                    href={mailtoUrl}
                    className="px-2.5 py-1.5 rounded-lg bg-background/80 dark:bg-white/10 hover:bg-accent hover:text-white hover:border-accent border border-border-custom text-[11px] font-heading font-bold uppercase tracking-wider text-text-light transition-all flex items-center gap-1"
                  >
                    <span>Mail ↗</span>
                  </a>
                </div>
              </div>

              {/* Footer Dismiss Link */}
              <button
                type="button"
                onClick={handleDismiss}
                className="relative text-xs text-text-muted hover:text-text-light transition-colors underline underline-offset-4 mt-3.5 block mx-auto text-center cursor-pointer"
              >
                Maybe later
              </button>
            </m.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
