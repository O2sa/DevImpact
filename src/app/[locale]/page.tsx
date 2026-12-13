import type { Metadata } from "next";
import { HomePageClient } from "@/features/home";
import { buildLegacyCompareRedirectScript, getHomeObservatoryData } from "@/features/home/services";
import { JsonLd } from "@/components/seo/json-ld";
import { toAbsoluteUrl } from "@/lib/seo";

export const revalidate = 604800;

export const metadata: Metadata = {
  title: "Open-Source Impact Observatory & Rankings",
  description:
    "Explore DevImpact's Open-Source Impact Observatory: global top GitHub developers, country impact rankings, and transparent repository, PR, and community scoring.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "DevImpact | Open-Source Impact Observatory & Rankings",
    description:
      "Global open-source observatory tracking top GitHub developers, country rankings, and transparent repository, PR, and community impact signals.",
    url: "/",
    images: [
      {
        url: toAbsoluteUrl("/og-image.svg"),
        width: 1200,
        height: 630,
        alt: "DevImpact Open-Source Impact Observatory & Rankings",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "DevImpact | Open-Source Impact Observatory & Rankings",
    description:
      "Explore global open-source rankings, country impact leaderboards, and transparent GitHub developer scoring.",
    images: [toAbsoluteUrl("/og-image.svg")],
  },
};

const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "DevImpact",
  url: toAbsoluteUrl("/"),
  description:
    "DevImpact Open-Source Impact Observatory & Rankings for GitHub repositories, merged pull requests, and community contributions.",
  potentialAction: {
    "@type": "SearchAction",
    target: `${toAbsoluteUrl("/compare")}?username={username1}&username={username2}`,
    "query-input": "required name=username1",
  },
};

const softwareSchema = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "DevImpact",
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web",
  url: toAbsoluteUrl("/"),
  description:
    "DevImpact Open-Source Impact Observatory & Rankings evaluating GitHub developers using repository, pull request, and community contribution impact signals.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
};

export default async function HomePage() {
  const shouldThrowOnDbError =
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build" &&
    Boolean(process.env.DATABASE_URL?.trim());

  const data = await getHomeObservatoryData(
    shouldThrowOnDbError ? { throwOnError: true } : undefined,
  );

  return (
    <>
      <JsonLd data={[websiteSchema, softwareSchema]} />
      <script
        id="legacy-compare-redirect"
        dangerouslySetInnerHTML={{ __html: buildLegacyCompareRedirectScript() }}
        suppressHydrationWarning
      />
      <HomePageClient data={data} />
    </>
  );
}
