import type { Metadata } from "next";
import { Suspense } from "react";
import { ComparePageClient, ComparePageFallback } from "@/features/comparison";
import { JsonLd } from "@/components/seo/json-ld";
import { toAbsoluteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Compare GitHub Developers",
  description:
    "Compare GitHub developers side by side with transparent repository, pull request, and community contribution impact scoring.",
  alternates: {
    canonical: "/compare",
  },
  openGraph: {
    title: "Compare GitHub Developers | DevImpact",
    description:
      "Analyze repository quality, merged PR impact, and community contribution signals in one comparison dashboard.",
    url: "/compare",
    images: [
      {
        url: toAbsoluteUrl("/og-image.svg"),
        width: 1200,
        height: 630,
        alt: "DevImpact GitHub developer comparison",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Compare GitHub Developers | DevImpact",
    description: "Compare open-source impact using repository, PR, and contribution analytics.",
    images: [toAbsoluteUrl("/og-image.svg")],
  },
};

const compareAppSchema = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "DevImpact",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web",
  url: toAbsoluteUrl("/compare"),
  description:
    "DevImpact compares GitHub developers using repository, pull request, and community contribution impact signals.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  potentialAction: {
    "@type": "SearchAction",
    target: `${toAbsoluteUrl("/compare")}?username={username1}&username={username2}`,
    "query-input": "required name=username1",
  },
};

export default function ComparePage() {
  return (
    <>
      <JsonLd data={compareAppSchema} />
      <Suspense fallback={<ComparePageFallback />}>
        <ComparePageClient />
      </Suspense>
    </>
  );
}
