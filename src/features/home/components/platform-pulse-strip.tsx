"use client";

import { AlertCircle } from "lucide-react";
import { useTranslation } from "@/components/providers/language-provider";
import type { HomePulseStats } from "../types";

type PlatformPulseStripProps = {
  pulse: HomePulseStats;
  isFallback: boolean;
};

export function formatCompactDeveloperCount(count: number, locale: string): string {
  if (!Number.isFinite(count) || count <= 0) return "0";
  if (count < 100) return Math.floor(count).toLocaleString(locale);
  if (count < 1_000) {
    const hundreds = Math.floor(count / 100) * 100;
    return `${hundreds.toLocaleString(locale)}+`;
  }
  if (count < 10_000) {
    const tenths = Math.floor(count / 100) / 10;
    const formatted = Number.isInteger(tenths) ? String(tenths) : tenths.toFixed(1);
    return `${formatted}k+`;
  }
  const thousands = Math.floor(count / 1_000);
  return `${thousands.toLocaleString(locale)}k+`;
}

export function PlatformPulseStrip({ pulse, isFallback }: PlatformPulseStripProps) {
  const { t, locale } = useTranslation();
  const formattedDevelopers = formatCompactDeveloperCount(pulse.totalDevelopers, locale);

  return (
    <section aria-label={t("home.pulse.developersLabel")} className="space-y-3">
      <div className="border-y border-border/80 py-5">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-border/70 rtl:lg:divide-x-reverse">
          {/* 1. Scored Developers */}
          <div className="space-y-1 lg:pe-6">
            <dt className="text-xs font-medium text-muted-foreground">
              {t("home.pulse.developersLabel")}
            </dt>
            <dd className="space-y-1">
              <span className="block text-2xl font-bold tabular-nums tracking-tight text-foreground sm:text-3xl">
                {formattedDevelopers}
              </span>
              <span className="block text-xs text-muted-foreground">
                {t("home.pulse.developersSub")}
              </span>
            </dd>
          </div>

          {/* 2. Active Countries */}
          <div className="space-y-1 lg:px-6">
            <dt className="text-xs font-medium text-muted-foreground">
              {t("home.pulse.countriesLabel")}
            </dt>
            <dd className="space-y-1">
              <span className="block text-2xl font-bold tabular-nums tracking-tight text-foreground sm:text-3xl">
                {pulse.activeCountries.toLocaleString(locale)}
              </span>
              <span className="block text-xs tabular-nums text-muted-foreground">
                {pulse.trackedCountries.toLocaleString(locale)} {t("home.pulse.countriesSub")}
              </span>
            </dd>
          </div>

          {/* 3. Peak Impact Score */}
          <div className="space-y-1 lg:px-6">
            <dt className="text-xs font-medium text-muted-foreground">
              {t("home.pulse.peakScoreLabel")}
            </dt>
            <dd className="space-y-1">
              <span className="block text-2xl font-bold tabular-nums tracking-tight text-foreground sm:text-3xl">
                {pulse.peakFinalScore}/100
              </span>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs tabular-nums text-muted-foreground">
                <span>
                  {t("home.pulse.rawPeak")}: {pulse.rawMaxFinalScore.toLocaleString(locale)}
                </span>
                <span>
                  {t("home.pulse.avgScoreSub")}: {pulse.avgFinalScore}
                </span>
              </div>
            </dd>
          </div>

          {/* 4. Scoring Model */}
          <div className="space-y-1 lg:ps-6">
            <dt className="text-xs font-medium text-muted-foreground">
              {t("home.pulse.scoringModelLabel")}
            </dt>
            <dd className="space-y-1 pt-0.5">
              <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-sm font-semibold tabular-nums text-primary">
                45 / 45 / 10
              </span>
              <span className="block text-xs text-muted-foreground">
                {t("home.pulse.scoringModelSub")}
              </span>
            </dd>
          </div>
        </dl>
      </div>

      {isFallback ? (
        <p
          role="status"
          className="inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-200"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t("home.pulse.engineFallback")}</span>
        </p>
      ) : null}
    </section>
  );
}
