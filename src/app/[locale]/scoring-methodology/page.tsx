import { Suspense } from "react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/json-ld";
import {
  ScoringMethodologyPageClient,
  formatCronSchedule,
  getMethodologyConfig,
  type MethodologyConfig,
} from "@/features/scoring";
import { toAbsoluteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Scoring Methodology",
  description:
    "Understand the DevImpact scoring algorithm in detail, including repo score, PR score, contribution score, normalization, and weighting.",
  alternates: {
    canonical: "/scoring-methodology",
  },
  openGraph: {
    title: "DevImpact Scoring Methodology",
    description:
      "Learn how DevImpact calculates GitHub developer comparison scores with transparent formulas and weighting.",
    url: "/scoring-methodology",
    images: [
      {
        url: toAbsoluteUrl("/og-image.svg"),
        width: 1200,
        height: 630,
        alt: "DevImpact scoring methodology overview",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "DevImpact Scoring Methodology",
    description:
      "Detailed breakdown of repository, pull request, contribution, and final score calculations.",
    images: [toAbsoluteUrl("/og-image.svg")],
  },
};

function buildMethodologyFaqSchema(config: MethodologyConfig) {
  const repoWeight = (config.weights.repoPct / 100).toFixed(2);
  const prWeight = (config.weights.prPct / 100).toFixed(2);
  const contributionWeight = (config.weights.contributionPct / 100).toFixed(2);
  const cadence = formatCronSchedule(config.leaderboard.cronSchedule, "en");
  const cacheClause = config.freshness.cacheEnabled
    ? ` (with ${config.freshness.cacheTtlDays}-day response caching)`
    : "";

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "How does DevImpact calculate final score?",
        acceptedAnswer: {
          "@type": "Answer",
          text: `DevImpact uses a weighted formula: finalScore = repoScore * ${repoWeight} + prScore * ${prWeight} + contributionScore * ${contributionWeight} (${config.weights.repoPct}% repository impact, ${config.weights.prPct}% external PRs, ${config.weights.contributionPct}% community engagement).`,
        },
      },
      {
        "@type": "Question",
        name: "What signals are included in repository score?",
        acceptedAnswer: {
          "@type": "Answer",
          text: `Repository score evaluates up to ${config.fetchLimits.repoCount} top public owned repositories using stars, forks, watchers, recency/activity factors, and ranking weights where the top ${config.penalties.topReposFullWeightCount} repositories carry full weight and remaining repositories count at ${config.penalties.remainingReposWeightPct}%.`,
        },
      },
      {
        "@type": "Question",
        name: "How does DevImpact prevent score gaming?",
        acceptedAnswer: {
          "@type": "Answer",
          text: `The algorithm reduces forked repositories by ${config.penalties.forkReductionPct}%, scales tiny PRs under ${config.penalties.smallPrLinesThreshold} lines to ${config.penalties.smallPrMultiplierPct}% and massive PRs over ${config.penalties.largePrLinesThreshold} lines to ${config.penalties.largePrMultiplierPct}%, applies diminishing returns for repeated contributions, and caps community contribution score at ${config.penalties.communityCapPct}% of (repoScore + prScore).`,
        },
      },
      {
        "@type": "Question",
        name: "How often are DevImpact scores and leaderboards updated?",
        acceptedAnswer: {
          "@type": "Answer",
          text: `On-demand developer lookups reuse stored profiles for up to ${config.freshness.userStaleDays} days${cacheClause}. Public leaderboards run on a ${cadence} schedule, refreshing up to ${config.leaderboard.refreshLimit} profiles older than ${config.leaderboard.userStaleDays} days per run.`,
        },
      },
    ],
  };
}

export default function ScoringMethodologyPage() {
  const config = getMethodologyConfig();
  const faqSchema = buildMethodologyFaqSchema(config);

  return (
    <>
      <JsonLd data={faqSchema} />
      <Suspense fallback={<div className="min-h-screen" />}>
        <ScoringMethodologyPageClient config={config} />
      </Suspense>
    </>
  );
}
