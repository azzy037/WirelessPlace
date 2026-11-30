import type { Metadata } from "next";
import { Estimator } from "@/components/estimator/Estimator";
import { getEstimatorProps } from "@/lib/catalog";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Instant Repair Estimate",
  description: "Get an instant price for iPhone, iPad, Samsung and Pixel repair in Plano, TX. Screen, battery, charge port, back glass and more.",
  alternates: { canonical: "/estimate" },
};

export default async function EstimatePage() {
  const props = await getEstimatorProps();
  return (
    <div className="container-page max-w-3xl py-6 sm:py-10">
      <Estimator {...props} headingLevel="h1" />
      <p className="mt-4 text-center text-sm text-slate-600">Estimates are free and don&apos;t commit you to anything.</p>
    </div>
  );
}
