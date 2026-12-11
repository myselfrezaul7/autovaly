import { Suspense } from "react";
import { Metadata } from "next";
import { getAllVehicles } from "@/lib/content";
import CustomComparisonClient from "@/components/CustomComparisonClient";

export const metadata: Metadata = {
  title: "Custom Comparison",
  description: "Compare any two vehicles side-by-side on Autovaly with complete head-to-head telemetry, performance, and pricing.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/compare/custom" },
};

export default function CustomComparisonPage() {
  const allVehicles = getAllVehicles();

  return (
    <Suspense fallback={<div className="min-h-screen animate-pulse bg-background" />}>
      <CustomComparisonClient allVehicles={allVehicles} />
    </Suspense>
  );
}
