"use client";

import { Vehicle } from "@/lib/types";
import { useUnits } from "@/lib/units-context";
import AnimatedCounter from "./ui/AnimatedCounter";

interface VehiclePerformanceProps {
  vehicle: Vehicle;
}

export default function VehiclePerformance({ vehicle }: VehiclePerformanceProps) {
  const { units, accelLabel, speedUnit, distanceUnit, convertSpeed, convertDistance } = useUnits();

  const isImperial = units === "imperial";

  const accelValue = vehicle.specs.acceleration060
    ? isImperial
      ? Number((vehicle.specs.acceleration060 * 0.96).toFixed(2))
      : vehicle.specs.acceleration060
    : 0;

  const accelDecimals = isImperial
    ? 2
    : Number.isInteger(accelValue)
      ? 1
      : (String(accelValue).split(".")[1]?.length ?? 1);

  return (
    <>
      <section>
        <h2 className="text-2xl font-bold mb-6 flex items-center gap-3">
          <span className="w-8 h-1 bg-accent rounded-full inline-block"></span>
          Performance
        </h2>
        <div className="bg-surface rounded-xl border border-border-custom overflow-hidden">
          <table className="w-full text-sm">
            <caption className="sr-only">Performance Specifications</caption>
            <tbody>
              <tr className="border-b border-border-custom">
                <th scope="row" className="py-4 px-6 text-muted font-medium w-1/3 text-left">Horsepower</th>
                <td className="py-4 px-6 font-bold">
                  {vehicle.specs.powerHp ? <><AnimatedCounter value={vehicle.specs.powerHp} /> hp</> : "N/A"}
                </td>
              </tr>
              <tr className="border-b border-border-custom">
                <th scope="row" className="py-4 px-6 text-muted font-medium text-left">Torque</th>
                <td className="py-4 px-6 font-bold">
                  {vehicle.specs.torqueNm ? <><AnimatedCounter value={vehicle.specs.torqueNm} /> Nm</> : "N/A"}
                </td>
              </tr>
              <tr className="border-b border-border-custom">
                <th scope="row" className="py-4 px-6 text-muted font-medium text-left">{accelLabel}</th>
                <td className="py-4 px-6 font-bold">
                  {vehicle.specs.acceleration060 ? (
                    <><AnimatedCounter value={accelValue} duration={1} decimals={accelDecimals} /> s</>
                  ) : (
                    "N/A"
                  )}
                </td>
              </tr>
              <tr className="border-b border-border-custom">
                <th scope="row" className="py-4 px-6 text-muted font-medium text-left">Top Speed</th>
                <td className="py-4 px-6 font-bold">
                  {vehicle.specs.topSpeedKmh ? (
                    <><AnimatedCounter value={convertSpeed(vehicle.specs.topSpeedKmh)} /> {speedUnit}</>
                  ) : (
                    "N/A"
                  )}
                </td>
              </tr>
              <tr>
                <th scope="row" className="py-4 px-6 text-muted font-medium text-left">Drivetrain</th>
                <td className="py-4 px-6 font-bold">{vehicle.specs.drivetrain}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {vehicle.evSpecs && (
        <section>
          <h2 className="text-2xl font-bold mb-6 flex items-center gap-3">
            <span className="w-8 h-1 bg-accent rounded-full inline-block"></span>
            Battery & Charging
          </h2>
          <div className="bg-surface rounded-xl border border-border-custom overflow-hidden">
            <table className="w-full text-sm">
              <caption className="sr-only">Battery & Charging Specifications</caption>
              <tbody>
                <tr className={`border-b border-border-custom transition-colors ${!isImperial ? "bg-accent/5" : ""}`}>
                  <th scope="row" className="py-4 px-6 text-muted font-medium w-1/3 text-left">
                    <span className="inline-flex items-center gap-2 flex-wrap">
                      <span>WLTP Range</span>
                      {!isImperial && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-accent/15 text-accent">
                          Primary
                        </span>
                      )}
                    </span>
                  </th>
                  <td className={`py-4 px-6 font-bold ${!isImperial ? "text-accent" : ""}`}>
                    {vehicle.evSpecs.rangeKm ? (
                      <><AnimatedCounter value={convertDistance(vehicle.evSpecs.rangeKm)} /> {distanceUnit}</>
                    ) : (
                      "N/A"
                    )}
                  </td>
                </tr>
                <tr className={`border-b border-border-custom transition-colors ${isImperial ? "bg-accent/5" : ""}`}>
                  <th scope="row" className="py-4 px-6 text-muted font-medium text-left">
                    <span className="inline-flex items-center gap-2 flex-wrap">
                      <span>EPA Range</span>
                      {isImperial && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-accent/15 text-accent">
                          Primary
                        </span>
                      )}
                    </span>
                  </th>
                  <td className={`py-4 px-6 font-bold ${isImperial ? "text-accent" : ""}`}>
                    {isImperial ? (
                      vehicle.evSpecs.rangeMiles || vehicle.evSpecs.rangeKm ? (
                        <><AnimatedCounter value={convertDistance(vehicle.evSpecs.rangeKm, vehicle.evSpecs.rangeMiles)} /> {distanceUnit}</>
                      ) : (
                        "N/A"
                      )
                    ) : vehicle.evSpecs.rangeMiles ? (
                      <><AnimatedCounter value={vehicle.evSpecs.rangeMiles} /> mi</>
                    ) : (
                      "N/A"
                    )}
                  </td>
                </tr>
                <tr className="border-b border-border-custom">
                  <th scope="row" className="py-4 px-6 text-muted font-medium text-left">Battery Capacity</th>
                  <td className="py-4 px-6 font-bold">
                    {vehicle.evSpecs.batteryKwh ? <><AnimatedCounter value={vehicle.evSpecs.batteryKwh} /> kWh</> : "N/A"}
                  </td>
                </tr>
                <tr className="border-b border-border-custom">
                  <th scope="row" className="py-4 px-6 text-muted font-medium text-left">Max DC Charging</th>
                  <td className="py-4 px-6 font-bold">
                    {vehicle.evSpecs.chargingSpeedKw ? <><AnimatedCounter value={vehicle.evSpecs.chargingSpeedKw} /> kW</> : "N/A"}
                  </td>
                </tr>
                <tr className="border-b border-border-custom">
                  <th scope="row" className="py-4 px-6 text-muted font-medium text-left">Fast Charge (10-80%)</th>
                  <td className="py-4 px-6 font-bold">{vehicle.evSpecs.chargingTime1080}</td>
                </tr>
                <tr>
                  <th scope="row" className="py-4 px-6 text-muted font-medium text-left">Efficiency</th>
                  <td className="py-4 px-6 font-bold">{vehicle.evSpecs.efficiency}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
