"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "@/components/providers/language-provider";
import {
  METHODOLOGY_SECTION_IDS,
  formatCronSchedule,
  getMethodologyConfig,
  type MethodologyConfig,
} from "../services/methodology-config";
import { ScoringMethodologyFlow } from "./scoring-methodology-flow";
import { ScoringMethodologySection } from "./scoring-methodology-section";

type Props = {
  config?: MethodologyConfig;
};

export function ScoringMethodologyPageClient({ config = getMethodologyConfig() }: Props) {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleBack = () => {
    const query = searchParams.toString();
    if (query) {
      router.push(`/?${query}`);
      return;
    }

    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }

    router.push("/");
  };

  const cronCadence = formatCronSchedule(config.leaderboard.cronSchedule, locale);
  const repoWeightDecimal = (config.weights.repoPct / 100).toFixed(2);
  const prWeightDecimal = (config.weights.prPct / 100).toFixed(2);
  const contributionWeightDecimal = (config.weights.contributionPct / 100).toFixed(2);

  const quickNavItems = [
    { id: METHODOLOGY_SECTION_IDS.flow, label: t("methodology.nav.flow") },
    { id: METHODOLOGY_SECTION_IDS.calculation, label: t("methodology.nav.calculation") },
    { id: METHODOLOGY_SECTION_IDS.penalties, label: t("methodology.nav.penalties") },
    { id: METHODOLOGY_SECTION_IDS.dataUpdates, label: t("methodology.nav.dataUpdates") },
    { id: METHODOLOGY_SECTION_IDS.limits, label: t("methodology.nav.limits") },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-10">
      <button
        type="button"
        onClick={handleBack}
        className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
        aria-label={t("methodology.back")}
      >
        <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" />
        {t("methodology.back")}
      </button>

      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight">{t("methodology.title")}</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">{t("methodology.intro")}</p>

        <nav aria-label={t("methodology.title")} className="flex flex-wrap gap-2 pt-1">
          {quickNavItems.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className="inline-flex items-center rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-muted"
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>

      <ScoringMethodologyFlow id={METHODOLOGY_SECTION_IDS.flow} config={config} />

      <section
        id={METHODOLOGY_SECTION_IDS.calculation}
        className="grid scroll-mt-28 gap-4 lg:grid-cols-2"
      >
        <ScoringMethodologySection
          id={`${METHODOLOGY_SECTION_IDS.calculation}-components`}
          title={t("methodology.sections.components.title")}
          points={[
            t("methodology.sections.components.repo"),
            t("methodology.sections.components.pr"),
            t("methodology.sections.components.contribution"),
            t("methodology.sections.components.final"),
          ]}
        />
        <ScoringMethodologySection
          id={`${METHODOLOGY_SECTION_IDS.calculation}-weights`}
          title={t("methodology.sections.weights.title")}
          description={t("methodology.sections.weights.description")}
          points={[
            t("methodology.sections.weights.formulaDynamic", {
              repoWeight: repoWeightDecimal,
              prWeight: prWeightDecimal,
              contributionWeight: contributionWeightDecimal,
            }),
            t("methodology.sections.weights.repoWeightDynamic", {
              pct: config.weights.repoPct,
            }),
            t("methodology.sections.weights.prWeightDynamic", {
              pct: config.weights.prPct,
            }),
            t("methodology.sections.weights.contributionWeightDynamic", {
              pct: config.weights.contributionPct,
            }),
          ]}
        />
        <ScoringMethodologySection
          id={`${METHODOLOGY_SECTION_IDS.calculation}-diminishing`}
          title={t("methodology.sections.diminishing.title")}
          points={[
            t("methodology.sections.diminishing.repoDynamic", {
              topCount: config.penalties.topReposFullWeightCount,
              restPct: config.penalties.remainingReposWeightPct,
            }),
            t("methodology.sections.diminishing.pr"),
          ]}
        />
        <ScoringMethodologySection
          id={`${METHODOLOGY_SECTION_IDS.calculation}-normalization`}
          title={t("methodology.sections.normalization.title")}
          points={[
            t("methodology.sections.normalization.formula"),
            t("methodology.sections.normalization.constantsDynamic", {
              repoK: config.normalizationK.repo,
              prK: config.normalizationK.pr,
              contributionK: config.normalizationK.contribution,
            }),
            t("methodology.sections.normalization.usage"),
          ]}
        />
      </section>

      <section
        id={METHODOLOGY_SECTION_IDS.penalties}
        className="grid scroll-mt-28 gap-4 lg:grid-cols-2"
      >
        <ScoringMethodologySection
          id={`${METHODOLOGY_SECTION_IDS.penalties}-rules`}
          title={t("methodology.sections.adjustments.title")}
          points={[
            t("methodology.sections.adjustments.forkDynamic", {
              reductionPct: config.penalties.forkReductionPct,
              keepPct: config.penalties.forkKeepPct,
            }),
            t("methodology.sections.adjustments.activityDynamic", {
              d1: config.penalties.repoActivityDays[0],
              d2: config.penalties.repoActivityDays[1],
              d3: config.penalties.repoActivityDays[2],
            }),
            t("methodology.sections.adjustments.sizeDynamic", {
              smallLines: config.penalties.smallPrLinesThreshold,
              smallPct: config.penalties.smallPrMultiplierPct,
              largeLines: config.penalties.largePrLinesThreshold,
              largePct: config.penalties.largePrMultiplierPct,
            }),
            t("methodology.sections.adjustments.zeroCommentDynamic", {
              zeroPct: config.penalties.zeroCommentMultiplierPct,
            }),
            t("methodology.sections.adjustments.contributionCapDynamic", {
              capPct: config.penalties.communityCapPct,
            }),
          ]}
        />
        <ScoringMethodologySection
          id={`${METHODOLOGY_SECTION_IDS.penalties}-signals`}
          title={t("methodology.sections.signals.title")}
          points={[
            t("methodology.sections.signals.purpose"),
            t("methodology.sections.signals.examples"),
          ]}
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <ScoringMethodologySection
          id={METHODOLOGY_SECTION_IDS.dataUpdates}
          title={t("methodology.sections.dataUpdates.title")}
          description={t("methodology.sections.dataUpdates.description")}
          points={[
            t("methodology.sections.dataUpdates.onDemand", {
              staleDays: config.freshness.userStaleDays,
            }),
            config.freshness.cacheEnabled
              ? t("methodology.sections.dataUpdates.cacheActive", {
                  cacheDays: config.freshness.cacheTtlDays,
                })
              : t("methodology.sections.dataUpdates.cacheDisabled", {
                  staleDays: config.freshness.userStaleDays,
                }),
            t("methodology.sections.dataUpdates.leaderboardSchedule", {
              cadence: cronCadence,
              seedLimit: config.leaderboard.seedLimit,
            }),
            t("methodology.sections.dataUpdates.leaderboardWindow", {
              staleDays: config.leaderboard.userStaleDays,
              refreshLimit: config.leaderboard.refreshLimit,
            }),
          ]}
        />
        <ScoringMethodologySection
          id={METHODOLOGY_SECTION_IDS.limits}
          title={t("methodology.sections.limits.title")}
          description={t("methodology.sections.limits.description")}
          points={[
            t("methodology.sections.limits.repos", {
              count: config.fetchLimits.repoCount,
            }),
            t("methodology.sections.limits.prs", {
              count: config.fetchLimits.prCount,
            }),
            t("methodology.sections.limits.community", {
              issues: config.fetchLimits.issueCount,
              discussions: config.fetchLimits.discussionCount,
            }),
            t("methodology.sections.limits.leaderboardDisplay", {
              countryLimit: config.leaderboard.countryDisplayLimit,
              worldwideLimit: config.leaderboard.worldwideDisplayLimit,
            }),
          ]}
        />
      </section>
    </div>
  );
}
