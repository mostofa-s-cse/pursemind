import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LandingPage } from "@/features/landing/landing-page";
import { LandingBazaar, LandingMidnight } from "@/features/landing/landing-variants";

// Temporary design previews for choosing the landing page. Not linked anywhere and not indexed; delete once a design is picked.
export const metadata: Metadata = { title: "Landing preview", robots: { index: false, follow: false } };

const VARIANTS = { a: LandingPage, b: LandingMidnight, c: LandingBazaar } as const;

export default async function LandingPreview({ params }: { params: Promise<{ variant: string }> }) {
  const Variant = VARIANTS[(await params).variant as keyof typeof VARIANTS];
  if (!Variant) notFound();
  return <Variant />;
}
