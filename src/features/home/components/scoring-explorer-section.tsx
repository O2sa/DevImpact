"use client";

import { useState } from "react";
import { ArrowRight, CheckCircle2, ShieldAlert, SlidersHorizontal } from "lucide-react";
import { Link } from "@/components/ui/link";
import { useTranslation } from "@/components/providers/language-provider";
import {
  COMMUNITY_CAP_RATIO,
  SCORE_NORMALIZATION_K,
  SCORING_WEIGHTS,
  normalizeScore,
} from "@/features/scoring/services/score-engine";
import { cn } from "@/utils";

type SignalValues = {
  repo: number;
  pr: number;
  community: number;
};

const ARCHETYPES = [
  {
    id: "maintainer",
    labelKey: "home.explorer.archetypeMaintainer",
    values: { repo: 420, pr: 90, community: 60 },
  },
  {
    id: "pr",
    labelKey: "home.explorer.archetypePr",
    values: { repo: 75, pr: 480, community: 80 },
  },
  {
    id: "community",
    labelKey: "home.explorer.archetypeCommunity",
    values: { repo: 40, pr: 60, community: 180 },
  },
] as const;

const SLIDER_SPECS = [
  {
    key: "repo",
    id: "explorer-slider-repo",
    labelKey: "home.explorer.repoSlider",
    shortKey: "home.topDevelopers.repoShort",
    weightPct: Math.round(SCORING_WEIGHTS.repo * 100),
    barClass: "bg-primary",
    accentClass: "accent-blue-600 dark:accent-blue-400",
  },
  {
    key: "pr",
    id: "explorer-slider-pr",
    labelKey: "home.explorer.prSlider",
    shortKey: "home.topDevelopers.prShort",
    weightPct: Math.round(SCORING_WEIGHTS.pr * 100),
    barClass: "bg-cyan-500",
    accentClass: "accent-cyan-500",
  },
  {
    key: "community",
    id: "explorer-slider-community",
    labelKey: "home.explorer.communitySlider",
    shortKey: "home.topDevelopers.communityShort",
    weightPct: Math.round(SCORING_WEIGHTS.contribution * 100),
    barClass: "bg-amber-500",
    accentClass: "accent-amber-500",
  },
] as const;

const SLIDER_MIN = 0;
const SLIDER_MAX = 600;
const SLIDER_STEP = 5;

export function ScoringExplorerSection() {
  const { t } = useTranslation();
  const [signals, setSignals] = useState<SignalValues>(ARCHETYPES[0].values);

  const communityCapLimit = COMMUNITY_CAP_RATIO * (signals.repo + signals.pr);
  const isCapActive = signals.community > communityCapLimit;
  const effectiveCommunity = Math.min(signals.community, communityCapLimit);

  const normalizedRepo = normalizeScore(signals.repo, SCORE_NORMALIZATION_K.repo);
  const normalizedPr = normalizeScore(signals.pr, SCORE_NORMALIZATION_K.pr);
  const normalizedCommunity = normalizeScore(
    effectiveCommunity,
    SCORE_NORMALIZATION_K.contribution,
  );

  const finalScore = Math.round(
    normalizedRepo * SCORING_WEIGHTS.repo +
      normalizedPr * SCORING_WEIGHTS.pr +
      normalizedCommunity * SCORING_WEIGHTS.contribution,
  );

  const normalizedByKey: Record<keyof SignalValues, number> = {
    repo: Math.round(normalizedRepo),
    pr: Math.round(normalizedPr),
    community: Math.round(normalizedCommunity),
  };

  const formattedEffectiveCommunity = Number.isInteger(effectiveCommunity)
    ? String(effectiveCommunity)
    : effectiveCommunity.toFixed(1);

  return (
    <section
      aria-labelledby="scoring-explorer-heading"
      className="rounded-3xl border border-border/80 bg-card/90 p-5 shadow-sm sm:p-8"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-border/70 pb-6 lg:flex-row lg:items-end">
        <div className="space-y-1.5">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-primary">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("home.explorer.eyebrow")}</span>
          </p>
          <h2
            id="scoring-explorer-heading"
            className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            {t("home.explorer.title")}
          </h2>
          <p className="max-w-2xl text-sm text-muted-foreground">{t("home.explorer.subtitle")}</p>
        </div>

        <Link
          href="/scoring-methodology"
          className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 transition-colors hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
        >
          <span>{t("home.explorer.cta")}</span>
          <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Controls: Archetypes + Range Sliders */}
        <div className="space-y-6 lg:col-span-7">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-muted-foreground">
              {t("home.explorer.archetypeLabel")}
            </p>
            <div className="flex flex-wrap gap-2">
              {ARCHETYPES.map((archetype) => {
                const isActive =
                  signals.repo === archetype.values.repo &&
                  signals.pr === archetype.values.pr &&
                  signals.community === archetype.values.community;

                return (
                  <button
                    key={archetype.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSignals(archetype.values)}
                    className={cn(
                      "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors motion-reduce:transition-none sm:text-sm",
                      "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                      isActive
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-border bg-background/80 text-foreground hover:border-primary/40 hover:bg-primary/5",
                    )}
                  >
                    {t(archetype.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4">
            {SLIDER_SPECS.map(({ key, id, labelKey, accentClass }) => (
              <div key={key} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                  <label htmlFor={id} className="font-semibold text-foreground">
                    {t(labelKey)}
                  </label>
                  <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-foreground">
                    {signals[key]}
                  </span>
                </div>
                <input
                  id={id}
                  type="range"
                  min={SLIDER_MIN}
                  max={SLIDER_MAX}
                  step={SLIDER_STEP}
                  value={signals[key]}
                  onChange={(e) => {
                    const nextValue = Number(e.target.value);
                    setSignals((prev) => ({
                      ...prev,
                      [key]: Number.isFinite(nextValue) ? nextValue : prev[key],
                    }));
                  }}
                  className={cn(
                    "h-2 w-full cursor-pointer rounded-lg bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    accentClass,
                  )}
                />
              </div>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">{t("home.explorer.rawWeightNote")}</p>
        </div>

        {/* Right Live Output */}
        <div className="flex flex-col justify-between gap-5 rounded-2xl border border-border/80 bg-muted/35 p-5 lg:col-span-5">
          <div className="flex items-start justify-between gap-4 border-b border-border/70 pb-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                {t("home.explorer.finalScoreLabel")}
              </p>
              <div className="mt-1 flex items-baseline gap-1 tabular-nums">
                <span
                  data-testid="explorer-final-score"
                  className="text-4xl font-bold tracking-tight text-foreground"
                >
                  {finalScore}
                </span>
                <span className="text-sm font-medium text-muted-foreground">/100</span>
              </div>
            </div>

            <div className="text-end">
              <p className="text-xs font-medium text-muted-foreground">
                {t("home.explorer.effectiveCommunity")}
              </p>
              <p
                data-testid="explorer-effective-community"
                className="mt-1 text-2xl font-bold tabular-nums text-foreground"
              >
                {formattedEffectiveCommunity}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {SLIDER_SPECS.map(({ key, shortKey, weightPct, barClass }) => {
              const normalizedVal = normalizedByKey[key];
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">
                      {t(shortKey)} <span className="text-muted-foreground">({weightPct}%)</span>
                    </span>
                    <span className="font-semibold tabular-nums text-foreground">
                      {normalizedVal}/100
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-background/80 ring-1 ring-border/50">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all motion-reduce:transition-none",
                        barClass,
                      )}
                      style={{ width: `${normalizedVal}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div
            role="status"
            className={cn(
              "flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium leading-relaxed",
              isCapActive
                ? "border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200"
                : "border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200",
            )}
          >
            {isCapActive ? (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {isCapActive
                ? t("home.explorer.capActiveNotice")
                : t("home.explorer.capInactiveNotice")}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
