"use client";

import { useState, useMemo } from "react";
import { Vehicle } from "@/lib/types";
import { useCurrency, eurFormatter, usdFormatter } from "@/lib/currency-context";

const eurDecimalFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const usdDecimalFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const TERM_OPTIONS = [24, 36, 48, 60, 72, 84] as const;

const CHARGER_PRESETS = [
  { id: "wallbox", label: "11 kW Home Wallbox", kw: 11, subtitle: "AC Overnight" },
  { id: "dc150", label: "150 kW DC Fast", kw: 150, subtitle: "Highway Fast" },
  { id: "dc350", label: "350 kW 800V Hypercharger", kw: 350, subtitle: "Ultra-Rapid" },
] as const;

interface VehicleCalculatorProps {
  vehicle: Vehicle;
}

export default function VehicleCalculator({ vehicle }: VehicleCalculatorProps) {
  const { currency, mounted } = useCurrency();
  const activeCurrency = mounted ? currency : "EUR";
  const hasEvSpecs = Boolean(vehicle.evSpecs);
  const isClassic = vehicle.year < 2015;
  const isZeroPrice = vehicle.priceUsd === 0 || vehicle.priceEur === 0;

  const [activeTab, setActiveTab] = useState<"finance" | "energy">("finance");

  // Finance & Lease state
  const [downPaymentPct, setDownPaymentPct] = useState<number>(20);
  const [apr, setApr] = useState<number>(4.9);
  const [termMonths, setTermMonths] = useState<number>(60);

  // EV Charging & Energy state
  const [selectedChargerId, setSelectedChargerId] = useState<string>("dc150");
  const [socStart, setSocStart] = useState<number>(10);
  const [socEnd, setSocEnd] = useState<number>(80);
  const [electricityPrice, setElectricityPrice] = useState<number>(0.32);

  // ICE / Hybrid / Collector state
  const [annualKm, setAnnualKm] = useState<number>(() => (isClassic ? 4500 : 15000));
  const [fuelConsumption, setFuelConsumption] = useState<number>(() => {
    if (vehicle.fuelType === "Hybrid") return 5.8;
    if (vehicle.fuelType === "Diesel") return 6.5;
    if (isClassic || vehicle.specs.powerHp >= 480) return 14.5;
    return 9.5;
  });
  const [fuelPrice, setFuelPrice] = useState<number>(1.85);

  const activePrice = activeCurrency === "EUR" ? vehicle.priceEur : vehicle.priceUsd;
  const fxRatio =
    vehicle.priceUsd > 0 && vehicle.priceEur > 0 ? vehicle.priceEur / vehicle.priceUsd : 0.92;

  const formatWhole = (amount: number) =>
    (activeCurrency === "EUR" ? eurFormatter : usdFormatter).format(Math.round(amount));

  const formatDecimal = (amount: number) =>
    (activeCurrency === "EUR" ? eurDecimalFormatter : usdDecimalFormatter).format(amount);

  const financeMetrics = useMemo(() => {
    if (activePrice <= 0) {
      return null;
    }

    const downPaymentAmount = activePrice * (downPaymentPct / 100);
    const financedPrincipal = Math.max(0, activePrice - downPaymentAmount);
    const monthlyRate = apr / 100 / 12;

    const monthlyLoanPayment =
      monthlyRate <= 0
        ? financedPrincipal / termMonths
        : (financedPrincipal * (monthlyRate * Math.pow(1 + monthlyRate, termMonths))) /
          (Math.pow(1 + monthlyRate, termMonths) - 1);

    const totalLoanRepayment = monthlyLoanPayment * termMonths;
    const totalInterest = Math.max(0, totalLoanRepayment - financedPrincipal);

    // Estimated 36-month lease using standard depreciation + money factor formula
    const residualRate = isClassic ? 0.72 : hasEvSpecs ? 0.56 : 0.6;
    const residualValue = activePrice * residualRate;
    const depreciationFee = Math.max(0, (financedPrincipal - residualValue) / 36);
    const moneyFactor = apr / 100 / 24;
    const financeFee = (financedPrincipal + residualValue) * moneyFactor;
    const monthlyLeasePayment = Math.max(0, depreciationFee + financeFee);

    const principalSharePct =
      totalLoanRepayment > 0 ? Math.min(100, Math.round((financedPrincipal / totalLoanRepayment) * 100)) : 100;

    return {
      downPaymentAmount,
      financedPrincipal,
      monthlyLoanPayment,
      totalInterest,
      monthlyLeasePayment,
      residualPct: Math.round(residualRate * 100),
      principalSharePct,
    };
  }, [activePrice, downPaymentPct, apr, termMonths, isClassic, hasEvSpecs]);

  const evMetrics = useMemo(() => {
    if (!vehicle.evSpecs) return null;

    const preset = CHARGER_PRESETS.find((p) => p.id === selectedChargerId) ?? CHARGER_PRESETS[1];
    const vehicleMaxKw = vehicle.evSpecs.chargingSpeedKw > 0 ? vehicle.evSpecs.chargingSpeedKw : preset.kw;
    const effectivePeakKw = Math.min(preset.kw, vehicleMaxKw);
    const isCappedByVehicle = preset.kw > vehicleMaxKw;
    const avgPowerKw = effectivePeakKw * 0.8; // 80% charging taper factor

    const socDelta = Math.max(5, socEnd - socStart);
    const energyAddedKwh = vehicle.evSpecs.batteryKwh * (socDelta / 100);
    const chargeMinutes = Math.max(1, Math.round((energyAddedKwh / avgPowerKw) * 60));
    const sessionCost = energyAddedKwh * electricityPrice;
    const rangeAddedKm = Math.round(vehicle.evSpecs.rangeKm * (socDelta / 100));

    const parsedEfficiency = parseFloat(vehicle.evSpecs.efficiency);
    const kwhPer100Km = Number.isFinite(parsedEfficiency) && parsedEfficiency > 0 ? parsedEfficiency : 18.5;
    const annualKwh = (15000 / 100) * kwhPer100Km;
    const annualEnergyCost = annualKwh * electricityPrice;

    return {
      preset,
      vehicleMaxKw,
      effectivePeakKw,
      isCappedByVehicle,
      energyAddedKwh,
      chargeMinutes,
      sessionCost,
      rangeAddedKm,
      kwhPer100Km,
      annualKwh,
      annualEnergyCost,
    };
  }, [vehicle.evSpecs, selectedChargerId, socStart, socEnd, electricityPrice]);

  const iceMetrics = useMemo(() => {
    const annualLiters = (annualKm / 100) * fuelConsumption;
    const annualFuelCost = annualLiters * fuelPrice;
    const fiveYearFuelCost = annualFuelCost * 5;

    const annualServiceUsd = isClassic
      ? 2800
      : vehicle.specs.powerHp >= 600
        ? 3200
        : vehicle.specs.powerHp >= 400
          ? 1900
          : 1100;

    const annualServiceLocal = activeCurrency === "EUR" ? annualServiceUsd * fxRatio : annualServiceUsd;
    const fiveYearServiceCost = annualServiceLocal * 5;
    const fiveYearTotalCost = fiveYearFuelCost + fiveYearServiceCost;
    const costPer100Km = fuelConsumption * fuelPrice;

    return {
      annualLiters,
      annualFuelCost,
      fiveYearFuelCost,
      fiveYearServiceCost,
      fiveYearTotalCost,
      costPer100Km,
    };
  }, [annualKm, fuelConsumption, fuelPrice, isClassic, vehicle.specs.powerHp, activeCurrency, fxRatio]);

  const formatDuration = (minutes: number) => {
    if (minutes < 60) return `${minutes} min`;
    const hrs = Math.floor(minutes / 60);
    const rem = minutes % 60;
    return `${minutes} min (${hrs}h ${rem}m)`;
  };

  return (
    <section aria-labelledby="vehicle-calculator-heading" className="scroll-mt-24">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h2 id="vehicle-calculator-heading" className="text-2xl font-bold flex items-center gap-3 text-text-light">
            <span className="w-8 h-1 bg-accent rounded-full inline-block" />
            Ownership, Finance & Energy Studio
          </h2>
          <p className="text-sm text-text-muted mt-1">
            Real-time payment modeling and {hasEvSpecs ? "DC/AC charging telemetry" : "5-year fuel & enthusiast maintenance budgeting"} in {activeCurrency}.
          </p>
        </div>

        {/* Interactive Mode Tabs */}
        <div
          role="tablist"
          aria-label="Calculator sections"
          className="inline-flex p-1 bg-surface border border-border-custom rounded-xl self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "finance"}
            onClick={() => setActiveTab("finance")}
            className={`px-4 py-2 rounded-lg text-xs font-heading font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === "finance"
                ? "bg-accent text-white shadow-md shadow-accent/25"
                : "text-text-muted hover:text-text-light"
            }`}
          >
            Finance &amp; Lease
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "energy"}
            onClick={() => setActiveTab("energy")}
            className={`px-4 py-2 rounded-lg text-xs font-heading font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
              activeTab === "energy"
                ? hasEvSpecs
                  ? "bg-[#00D2D3] text-black shadow-md shadow-[#00D2D3]/25"
                  : "bg-[#D4AF37] text-black shadow-md shadow-[#D4AF37]/25"
                : "text-text-muted hover:text-text-light"
            }`}
          >
            {hasEvSpecs ? "EV Charging & Energy" : "Fuel & Collector Ownership"}
          </button>
        </div>
      </div>

      <div className="bg-surface border border-border-custom rounded-2xl p-6 md:p-8 shadow-xl relative overflow-hidden">
        {/* Subtle top accent stripe */}
        <div
          className="absolute top-0 left-0 right-0 h-1"
          style={{
            background:
              activeTab === "finance"
                ? "linear-gradient(90deg, #E8232A, #D4AF37)"
                : hasEvSpecs
                  ? "linear-gradient(90deg, #00D2D3, #00B894)"
                  : "linear-gradient(90deg, #D4AF37, #E8232A)",
          }}
        />

        {activeTab === "finance" ? (
          isZeroPrice || !financeMetrics ? (
            <div className="py-8 px-4 text-center max-w-xl mx-auto">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00D2D3]/10 border border-[#00D2D3]/30 text-[#00D2D3] text-[11px] font-bold uppercase tracking-widest mb-4">
                Non-Retail Fleet / Concept Vehicle
              </div>
              <h3 className="text-xl font-heading font-extrabold text-text-light mb-2">
                Consumer Financing Unavailable
              </h3>
              <p className="text-sm text-text-muted leading-relaxed mb-6">
                The {vehicle.year} {vehicle.make} {vehicle.model} is an autonomous fleet or prototype platform without a retail MSRP, so consumer loan and lease figures are not applicable.
              </p>
              {hasEvSpecs && (
                <button
                  type="button"
                  onClick={() => setActiveTab("energy")}
                  className="px-5 py-2.5 rounded-xl bg-[#00D2D3] text-black font-heading font-extrabold text-xs uppercase tracking-wider hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Open EV Charging &amp; Energy Estimator →
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Controls */}
              <div className="lg:col-span-7 space-y-6">
                {/* Down Payment */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="calc-down-payment" className="text-xs font-bold uppercase tracking-wider text-text-muted">
                      Down Payment
                    </label>
                    <span className="text-sm font-extrabold text-text-light tabular-nums">
                      {downPaymentPct}%{" "}
                      <span className="text-text-muted font-semibold">
                        ({formatWhole(financeMetrics.downPaymentAmount)})
                      </span>
                    </span>
                  </div>
                  <input
                    id="calc-down-payment"
                    type="range"
                    min={0}
                    max={50}
                    step={1}
                    value={downPaymentPct}
                    onChange={(e) => setDownPaymentPct(Number(e.target.value))}
                    className="w-full h-2 rounded-lg bg-background appearance-none cursor-pointer accent-[#E8232A]"
                  />
                  <div className="flex justify-between text-[10px] font-bold text-text-muted mt-1.5">
                    <span>0%</span>
                    <span>20% Standard</span>
                    <span>50%</span>
                  </div>
                </div>

                {/* APR */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="calc-apr" className="text-xs font-bold uppercase tracking-wider text-text-muted">
                      Interest Rate (APR)
                    </label>
                    <span className="text-sm font-extrabold text-text-light tabular-nums">
                      {apr.toFixed(1)}%
                    </span>
                  </div>
                  <input
                    id="calc-apr"
                    type="range"
                    min={0}
                    max={9.9}
                    step={0.1}
                    value={apr}
                    onChange={(e) => setApr(Number(e.target.value))}
                    className="w-full h-2 rounded-lg bg-background appearance-none cursor-pointer accent-[#E8232A]"
                  />
                  <div className="flex items-center justify-between gap-2 mt-2">
                    <span className="text-[10px] font-bold text-text-muted">Quick APR:</span>
                    <div className="flex flex-wrap gap-1.5">
                      {[0, 1.9, 4.9, 6.9, 9.9].map((presetApr) => (
                        <button
                          key={presetApr}
                          type="button"
                          onClick={() => setApr(presetApr)}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
                            Math.abs(apr - presetApr) < 0.05
                              ? "bg-accent/20 border-accent text-accent"
                              : "bg-background border-border-custom text-text-muted hover:text-text-light"
                          }`}
                        >
                          {presetApr === 0 ? "0% Promo" : `${presetApr}%`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Term Selector */}
                <div>
                  <span className="block text-xs font-bold uppercase tracking-wider text-text-muted mb-2.5">
                    Loan Term (Months)
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {TERM_OPTIONS.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setTermMonths(term)}
                        className={`py-2.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer tabular-nums ${
                          termMonths === term
                            ? "bg-accent border-accent text-white shadow-lg shadow-accent/25"
                            : "bg-background border-border-custom text-text-muted hover:border-accent/50 hover:text-text-light"
                        }`}
                      >
                        {term} mo
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live Readouts */}
              <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                <div className="bg-background/80 border border-accent/40 rounded-2xl p-5">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-extrabold uppercase tracking-widest text-accent">
                      Est. Monthly Loan
                    </span>
                    <span className="text-[10px] font-bold text-text-muted">
                      {termMonths} mo @ {apr.toFixed(1)}%
                    </span>
                  </div>
                  <div className="text-3xl sm:text-4xl font-heading font-extrabold text-text-light tabular-nums">
                    {formatWhole(financeMetrics.monthlyLoanPayment)}
                    <span className="text-sm font-semibold text-text-muted">/mo</span>
                  </div>
                  {/* Principal vs Interest bar */}
                  <div className="mt-4">
                    <div className="h-2 w-full rounded-full bg-surface overflow-hidden flex">
                      <div
                        className="h-full bg-[#00D2D3] transition-all duration-300"
                        style={{ width: `${financeMetrics.principalSharePct}%` }}
                      />
                      <div
                        className="h-full bg-[#D4AF37] transition-all duration-300"
                        style={{ width: `${100 - financeMetrics.principalSharePct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] font-bold mt-1.5 text-text-muted">
                      <span className="text-[#00D2D3]">Principal {financeMetrics.principalSharePct}%</span>
                      <span className="text-[#D4AF37]">Interest {100 - financeMetrics.principalSharePct}%</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-background/60 border border-border-custom rounded-xl p-3.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted block mb-1">
                      Financed Principal
                    </span>
                    <span className="text-base font-extrabold text-text-light tabular-nums">
                      {formatWhole(financeMetrics.financedPrincipal)}
                    </span>
                  </div>
                  <div className="bg-background/60 border border-border-custom rounded-xl p-3.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted block mb-1">
                      Total Interest
                    </span>
                    <span className="text-base font-extrabold text-[#D4AF37] tabular-nums">
                      {formatWhole(financeMetrics.totalInterest)}
                    </span>
                  </div>
                </div>

                <div className="bg-background/60 border border-[#00D2D3]/30 rounded-xl p-4 flex items-center justify-between gap-4">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#00D2D3] block">
                      Est. 36-Mo Lease
                    </span>
                    <span className="text-[11px] text-text-muted">
                      Assumes {financeMetrics.residualPct}% residual value
                    </span>
                  </div>
                  <div className="text-xl font-heading font-extrabold text-text-light tabular-nums">
                    {formatWhole(financeMetrics.monthlyLeasePayment)}
                    <span className="text-xs font-medium text-text-muted">/mo</span>
                  </div>
                </div>
              </div>
            </div>
          )
        ) : hasEvSpecs && evMetrics ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* EV Charging Controls */}
            <div className="lg:col-span-7 space-y-6">
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-text-muted">
                    Charger Architecture
                  </span>
                  <span className="text-[11px] font-bold text-[#00D2D3]">
                    Vehicle Peak: {evMetrics.vehicleMaxKw} kW
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {CHARGER_PRESETS.map((preset) => {
                    const active = selectedChargerId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setSelectedChargerId(preset.id)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          active
                            ? "bg-[#00D2D3]/15 border-[#00D2D3] text-text-light shadow-lg shadow-[#00D2D3]/10"
                            : "bg-background border-border-custom text-text-muted hover:border-[#00D2D3]/50 hover:text-text-light"
                        }`}
                      >
                        <div className="text-xs font-extrabold text-text-light leading-tight">
                          {preset.label}
                        </div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#00D2D3] mt-1">
                          {preset.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {evMetrics.isCappedByVehicle && (
                  <p className="text-[11px] text-[#D4AF37] font-semibold mt-2">
                    Note: Charger output capped at this vehicle&apos;s {evMetrics.vehicleMaxKw} kW onboard peak (80% taper factor applied).
                  </p>
                )}
              </div>

              {/* SoC Start -> End */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="calc-soc-start" className="text-xs font-bold uppercase tracking-wider text-text-muted">
                      Start SoC
                    </label>
                    <span className="text-sm font-extrabold text-text-light tabular-nums">{socStart}%</span>
                  </div>
                  <input
                    id="calc-soc-start"
                    type="range"
                    min={0}
                    max={90}
                    step={5}
                    value={socStart}
                    onChange={(e) => setSocStart(Math.min(Number(e.target.value), socEnd - 5))}
                    className="w-full h-2 rounded-lg bg-background appearance-none cursor-pointer accent-[#00D2D3]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="calc-soc-end" className="text-xs font-bold uppercase tracking-wider text-text-muted">
                      Target SoC
                    </label>
                    <span className="text-sm font-extrabold text-[#00D2D3] tabular-nums">{socEnd}%</span>
                  </div>
                  <input
                    id="calc-soc-end"
                    type="range"
                    min={15}
                    max={100}
                    step={5}
                    value={socEnd}
                    onChange={(e) => setSocEnd(Math.max(Number(e.target.value), socStart + 5))}
                    className="w-full h-2 rounded-lg bg-background appearance-none cursor-pointer accent-[#00D2D3]"
                  />
                </div>
              </div>

              {/* Visual SoC Battery Gauge */}
              <div className="bg-background/70 border border-border-custom rounded-xl p-3.5">
                <div className="flex justify-between text-[11px] font-bold mb-2">
                  <span className="text-text-muted">
                    Battery Window: <span className="text-text-light">{socStart}% → {socEnd}%</span>
                  </span>
                  <span className="text-[#00D2D3] tabular-nums">
                    +{evMetrics.energyAddedKwh.toFixed(1)} kWh / +{evMetrics.rangeAddedKm} km
                  </span>
                </div>
                <div className="h-3 w-full rounded-full bg-surface overflow-hidden relative border border-border-custom">
                  <div
                    className="absolute top-0 bottom-0 bg-text-muted/30 transition-all duration-200"
                    style={{ left: "0%", width: `${socStart}%` }}
                  />
                  <div
                    className="absolute top-0 bottom-0 bg-[#00D2D3] transition-all duration-200"
                    style={{ left: `${socStart}%`, width: `${socEnd - socStart}%` }}
                  />
                </div>
              </div>

              {/* Electricity Price */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="calc-kwh-price" className="text-xs font-bold uppercase tracking-wider text-text-muted">
                    Electricity Rate
                  </label>
                  <span className="text-sm font-extrabold text-text-light tabular-nums">
                    {formatDecimal(electricityPrice)}/kWh
                  </span>
                </div>
                <input
                  id="calc-kwh-price"
                  type="range"
                  min={0.18}
                  max={0.55}
                  step={0.01}
                  value={electricityPrice}
                  onChange={(e) => setElectricityPrice(Number(e.target.value))}
                  className="w-full h-2 rounded-lg bg-background appearance-none cursor-pointer accent-[#00D2D3]"
                />
                <div className="flex justify-between text-[10px] font-bold text-text-muted mt-1.5">
                  <span>{formatDecimal(0.18)}/kWh Home Off-Peak</span>
                  <span>{formatDecimal(0.55)}/kWh Highway DC</span>
                </div>
              </div>
            </div>

            {/* EV Output Readouts */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-4">
              <div className="bg-background/80 border border-[#00D2D3]/40 rounded-2xl p-5">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#00D2D3]">
                    Est. Time to Target
                  </span>
                  <span className="text-[10px] font-bold text-text-muted">
                    {evMetrics.effectivePeakKw} kW peak · 80% taper
                  </span>
                </div>
                <div className="text-3xl sm:text-4xl font-heading font-extrabold text-text-light tabular-nums">
                  {formatDuration(evMetrics.chargeMinutes)}
                </div>
                <p className="text-xs text-text-muted mt-2">
                  Delivers {evMetrics.energyAddedKwh.toFixed(1)} kWh into {vehicle.evSpecs?.batteryKwh} kWh pack (+{evMetrics.rangeAddedKm} km WLTP).
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-background/60 border border-border-custom rounded-xl p-4">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted block mb-1">
                    Session Cost
                  </span>
                  <span className="text-xl font-heading font-extrabold text-text-light tabular-nums">
                    {formatDecimal(evMetrics.sessionCost)}
                  </span>
                </div>
                <div className="bg-background/60 border border-border-custom rounded-xl p-4">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted block mb-1">
                    Avg Efficiency
                  </span>
                  <span className="text-xl font-heading font-extrabold text-[#00D2D3] tabular-nums">
                    {evMetrics.kwhPer100Km} <span className="text-xs font-semibold text-text-muted">kWh/100</span>
                  </span>
                </div>
              </div>

              <div className="bg-background/60 border border-border-custom rounded-xl p-4 flex items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#D4AF37] block">
                    Annual Energy Cost (15,000 km)
                  </span>
                  <span className="text-[11px] text-text-muted">
                    {Math.round(evMetrics.annualKwh).toLocaleString()} kWh / year
                  </span>
                </div>
                <div className="text-2xl font-heading font-extrabold text-text-light tabular-nums">
                  {formatWhole(evMetrics.annualEnergyCost)}
                  <span className="text-xs font-medium text-text-muted">/yr</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* ICE / Collector Controls */}
            <div className="lg:col-span-7 space-y-6">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="calc-annual-km" className="text-xs font-bold uppercase tracking-wider text-text-muted">
                    Annual Distance Driven
                  </label>
                  <span className="text-sm font-extrabold text-text-light tabular-nums">
                    {annualKm.toLocaleString()} km/yr
                  </span>
                </div>
                <input
                  id="calc-annual-km"
                  type="range"
                  min={2000}
                  max={25000}
                  step={500}
                  value={annualKm}
                  onChange={(e) => setAnnualKm(Number(e.target.value))}
                  className="w-full h-2 rounded-lg bg-background appearance-none cursor-pointer accent-[#D4AF37]"
                />
                <div className="flex justify-between text-[10px] font-bold text-text-muted mt-1.5">
                  <span>2,000 km (Collector)</span>
                  <span>15,000 km (Daily)</span>
                  <span>25,000 km</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="calc-consumption" className="text-xs font-bold uppercase tracking-wider text-text-muted">
                    Avg Fuel Consumption
                  </label>
                  <span className="text-sm font-extrabold text-text-light tabular-nums">
                    {fuelConsumption.toFixed(1)} L/100km
                  </span>
                </div>
                <input
                  id="calc-consumption"
                  type="range"
                  min={4.0}
                  max={25.0}
                  step={0.5}
                  value={fuelConsumption}
                  onChange={(e) => setFuelConsumption(Number(e.target.value))}
                  className="w-full h-2 rounded-lg bg-background appearance-none cursor-pointer accent-[#D4AF37]"
                />
                <div className="flex justify-between text-[10px] font-bold text-text-muted mt-1.5">
                  <span>4.0 L/100km</span>
                  <span>12.0 L/100km</span>
                  <span>25.0 L/100km</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label htmlFor="calc-fuel-price" className="text-xs font-bold uppercase tracking-wider text-text-muted">
                    Fuel Price
                  </label>
                  <span className="text-sm font-extrabold text-text-light tabular-nums">
                    {formatDecimal(fuelPrice)}/L
                  </span>
                </div>
                <input
                  id="calc-fuel-price"
                  type="range"
                  min={1.1}
                  max={2.6}
                  step={0.05}
                  value={fuelPrice}
                  onChange={(e) => setFuelPrice(Number(e.target.value))}
                  className="w-full h-2 rounded-lg bg-background appearance-none cursor-pointer accent-[#D4AF37]"
                />
                <div className="flex justify-between text-[10px] font-bold text-text-muted mt-1.5">
                  <span>{formatDecimal(1.1)}/L</span>
                  <span>{formatDecimal(1.85)}/L</span>
                  <span>{formatDecimal(2.6)}/L</span>
                </div>
              </div>
            </div>

            {/* ICE / 5-Year Collector Ownership Output */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-4">
              <div className="bg-background/80 border border-[#D4AF37]/40 rounded-2xl p-5">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#D4AF37]">
                    Annual Fuel Cost
                  </span>
                  <span className="text-[10px] font-bold text-text-muted">
                    {Math.round(iceMetrics.annualLiters).toLocaleString()} L / yr
                  </span>
                </div>
                <div className="text-3xl sm:text-4xl font-heading font-extrabold text-text-light tabular-nums">
                  {formatWhole(iceMetrics.annualFuelCost)}
                  <span className="text-sm font-semibold text-text-muted">/yr</span>
                </div>
                <p className="text-xs text-text-muted mt-1.5">
                  Energy intensity: {formatDecimal(iceMetrics.costPer100Km)} per 100 km
                </p>
              </div>

              <div className="bg-background/60 border border-border-custom rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-heading font-extrabold uppercase tracking-wider text-text-light">
                    5-Year Enthusiast {isClassic ? "Collector" : "Ownership"} Summary
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#D4AF37]/15 text-[#D4AF37] text-[10px] font-extrabold uppercase">
                    {isClassic ? "Heritage Class" : vehicle.fuelType}
                  </span>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-text-muted">5-Year Fuel Total ({(annualKm * 5).toLocaleString()} km)</span>
                    <span className="font-bold text-text-light tabular-nums">{formatWhole(iceMetrics.fiveYearFuelCost)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-text-muted">Est. 5-Year Scheduled Service &amp; Tires</span>
                    <span className="font-bold text-text-light tabular-nums">{formatWhole(iceMetrics.fiveYearServiceCost)}</span>
                  </div>
                  <div className="pt-2 border-t border-border-custom flex justify-between items-baseline">
                    <span className="font-bold text-text-light">5-Year Running Total</span>
                    <span className="text-lg font-heading font-extrabold text-[#D4AF37] tabular-nums">
                      {formatWhole(iceMetrics.fiveYearTotalCost)}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-text-muted leading-snug">
                  {isClassic
                    ? "Classic preservation assumes specialist fluid intervals, climate storage care, and low-mileage collector insurance profiles."
                    : "Includes estimated routine factory servicing, fluids, and performance tire wear over 60 months."}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
