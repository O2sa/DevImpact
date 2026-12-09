import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/json-ld";
import { toAbsoluteUrl } from "@/lib/seo";
import { AboutPageClient } from "./about-page-client";
import { getBuildTimeContributors } from "./contributors";

export const metadata: Metadata = {
  title: "About DevImpact",
  description:
    "Learn why DevImpact was built, its platform goals, core fairness values, and open-source commitment to measuring real developer impact.",
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    type: "website",
    title: "About DevImpact | Goals, Story & Values",
    description:
      "Discover why DevImpact exists and how it evaluates real open-source impact beyond vanity GitHub counters.",
    url: "/about",
    images: [
      {
        url: toAbsoluteUrl("/og-image.svg"),
        width: 1200,
        height: 630,
        alt: "About DevImpact open-source impact platform",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "About DevImpact | Goals, Story & Values",
    description:
      "Discover why DevImpact exists and how it evaluates real open-source impact beyond vanity GitHub counters.",
    images: [toAbsoluteUrl("/og-image.svg")],
  },
};

const aboutPageSchema = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  name: "About DevImpact",
  description:
    "Platform goals, motivation, and core values behind DevImpact's deterministic open-source developer impact evaluation.",
  url: toAbsoluteUrl("/about"),
  isPartOf: {
    "@type": "WebSite",
    name: "DevImpact",
    url: toAbsoluteUrl("/"),
  },
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: toAbsoluteUrl("/"),
    },
    {
      "@type": "ListItem",
      position: 2,
      name: "About",
      item: toAbsoluteUrl("/about"),
    },
  ],
};

export default async function AboutPage() {
  const contributors = await getBuildTimeContributors();

  return (
    <>
      <JsonLd data={[aboutPageSchema, breadcrumbSchema]} />
      <AboutPageClient contributors={contributors} />
    </>
  );
}
