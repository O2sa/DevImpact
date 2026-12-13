"use client";

import { useMemo, useState } from "react";
import type { Route } from "next";
import { ArrowRight, Globe, Users } from "lucide-react";
import { Avatar } from "@/components/ui";
import { Link } from "@/components/ui/link";
import { useTranslation } from "@/components/providers/language-provider";
import { cn } from "@/utils";
import type { HomeCountryStat } from "../types";

type CountrySortMode = "total" | "developers" | "average";

type TopCountriesSectionProps = {
  countries: HomeCountryStat[];
};

const SORT_TABS = [
  { id: "total", labelKey: "home.topCountries.sortTotal" },
  { id: "developers", labelKey: "home.topCountries.sortDevelopers" },
  { id: "average", labelKey: "home.topCountries.sortAverage" },
] as const;

function sortCountries(countries: HomeCountryStat[], mode: CountrySortMode): HomeCountryStat[] {
  return [...countries].sort((a, b) => {
    if (mode === "developers") {
      if (b.developerCount !== a.developerCount) return b.developerCount - a.developerCount;
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      return a.rank - b.rank;
    }

    if (mode === "average") {
      if (b.rawAvgFinalScore !== a.rawAvgFinalScore) {
        return b.rawAvgFinalScore - a.rawAvgFinalScore;
      }
      if (b.developerCount !== a.developerCount) return b.developerCount - a.developerCount;
      return a.rank - b.rank;
    }

    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (b.developerCount !== a.developerCount) return b.developerCount - a.developerCount;
    return a.rank - b.rank;
  });
}

function CountryFlag({
  countryCode,
  title,
  sizeClass = "h-4 w-4",
}: {
  countryCode: string | null;
  title: string;
  sizeClass?: string;
}) {
  if (countryCode) {
    return (
      <span
        className={cn(`fi fi-${countryCode} fis inline-block shrink-0 rounded-sm`, sizeClass)}
        title={title}
        aria-hidden="true"
      />
    );
  }
  return <Globe className={cn("shrink-0 text-muted-foreground", sizeClass)} aria-hidden="true" />;
}

export function TopCountriesSection({ countries }: TopCountriesSectionProps) {
  const { t, locale } = useTranslation();
  const [sortMode, setSortMode] = useState<CountrySortMode>("total");

  const topTen = useMemo(
    () => sortCountries(countries, sortMode).slice(0, 10),
    [countries, sortMode],
  );
  const featuredThree = topTen.slice(0, 3);
  const restSeven = topTen.slice(3, 10);

  return (
    <section aria-labelledby="top-countries-heading" className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-wide text-primary">
            {t("home.topCountries.eyebrow")}
          </p>
          <h2
            id="top-countries-heading"
            className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            {t("home.topCountries.title")}
          </h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {t("home.topCountries.subtitle")}
          </p>
        </div>

        <Link
          href="/leaderboard"
          className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 transition-colors hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
        >
          <span>{t("home.topCountries.viewAll")}</span>
          <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
        </Link>
      </div>

      {countries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-10 text-center">
          <Globe className="mx-auto mb-3 h-7 w-7 text-muted-foreground/70" aria-hidden="true" />
          <h3 className="text-base font-semibold text-foreground">
            {t("home.topCountries.emptyTitle")}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {t("home.topCountries.emptyDesc")}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Metric Switcher */}
          <div
            role="tablist"
            aria-label={t("home.topCountries.title")}
            className="inline-flex flex-wrap rounded-xl border border-border/80 bg-muted/50 p-1"
          >
            {SORT_TABS.map(({ id, labelKey }) => {
              const selected = sortMode === id;
              return (
                <button
                  key={id}
                  id={`countries-tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`countries-panel-${id}`}
                  onClick={() => setSortMode(id)}
                  className={cn(
                    "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors motion-reduce:transition-none sm:text-sm",
                    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    selected
                      ? "bg-background text-foreground shadow-sm ring-1 ring-border/70"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t(labelKey)}
                </button>
              );
            })}
          </div>

          <div
            id={`countries-panel-${sortMode}`}
            role="tabpanel"
            aria-labelledby={`countries-tab-${sortMode}`}
            className="space-y-4"
          >
            {/* Top 3 Featured Country Cards */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {featuredThree.map((country, idx) => {
                const leaderDisplayName = country.leader.name?.trim() || country.leader.username;

                return (
                  <Link
                    key={country.country}
                    href={`/leaderboard/${encodeURIComponent(country.country)}` as Route}
                    className={cn(
                      "group flex flex-col justify-between gap-4 rounded-2xl border bg-card/90 p-5 shadow-sm transition-colors hover:border-primary/50 hover:bg-primary/[0.03] motion-reduce:transition-none",
                      "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                      idx === 0 ? "border-primary/40" : "border-border/80",
                    )}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <CountryFlag
                            countryCode={country.countryCode}
                            title={country.title}
                            sizeClass="h-5 w-5"
                          />
                          <h3 className="truncate text-base font-bold text-foreground group-hover:text-primary">
                            {country.title}
                          </h3>
                        </div>
                        <span className="shrink-0 rounded-full border border-border bg-muted/60 px-2.5 py-0.5 text-xs font-bold tabular-nums text-foreground">
                          #{idx + 1}
                        </span>
                      </div>

                      <dl className="grid grid-cols-3 gap-2 border-y border-border/60 py-3 text-xs">
                        <div>
                          <dt className="text-muted-foreground">
                            {t("home.topCountries.totalImpactLabel")}
                          </dt>
                          <dd className="mt-0.5 font-bold tabular-nums text-foreground">
                            {country.totalScore.toLocaleString(locale)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">
                            {t("home.topCountries.developersCount")}
                          </dt>
                          <dd className="mt-0.5 font-bold tabular-nums text-foreground">
                            {country.developerCount.toLocaleString(locale)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">
                            {t("home.topCountries.avgRawLabel")}
                          </dt>
                          <dd className="mt-0.5 font-bold tabular-nums text-foreground">
                            {country.avgFinalScore}/100
                            <span className="block text-[11px] font-normal text-muted-foreground">
                              {country.rawAvgFinalScore.toLocaleString(locale)}
                            </span>
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <Avatar
                          src={country.leader.avatarUrl}
                          alt={t("comparison.avatarAlt", { name: leaderDisplayName })}
                          size={28}
                          className="shrink-0"
                        />
                        <div className="min-w-0 text-xs">
                          <p className="text-[11px] text-muted-foreground">
                            {t("home.topCountries.leaderLabel")}
                          </p>
                          <p className="truncate font-semibold text-foreground">
                            @{country.leader.username}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold tabular-nums text-primary">
                        {country.leader.finalScore}/100
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>

            {/* Ranks 4-10 Compact 2-Column Ledger */}
            {restSeven.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {restSeven.map((country, idx) => {
                  const leaderDisplayName = country.leader.name?.trim() || country.leader.username;

                  return (
                    <Link
                      key={country.country}
                      href={`/leaderboard/${encodeURIComponent(country.country)}` as Route}
                      className="group flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-card/80 px-4 py-3 transition-colors hover:border-primary/40 hover:bg-primary/[0.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="w-6 shrink-0 text-xs font-bold tabular-nums text-muted-foreground">
                          #{idx + 4}
                        </span>
                        <CountryFlag countryCode={country.countryCode} title={country.title} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
                            {country.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs tabular-nums text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3 w-3" aria-hidden="true" />
                              {country.developerCount.toLocaleString(locale)}{" "}
                              {t("home.topCountries.developersCount")}
                            </span>
                            <span>
                              {t("home.topCountries.totalImpactLabel")}:{" "}
                              {country.totalScore.toLocaleString(locale)}
                            </span>
                            <span>
                              {t("home.topCountries.avgRawLabel")}:{" "}
                              {country.rawAvgFinalScore.toLocaleString(locale)} (
                              {country.avgFinalScore}/100)
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex min-w-0 shrink-0 items-center gap-2">
                        <Avatar
                          src={country.leader.avatarUrl}
                          alt={t("comparison.avatarAlt", { name: leaderDisplayName })}
                          size={24}
                          className="hidden sm:inline-block"
                        />
                        <div className="min-w-0 text-end text-xs tabular-nums">
                          <p className="max-w-[140px] truncate font-medium text-foreground">
                            @{country.leader.username}
                          </p>
                          <p className="text-[11px] font-semibold text-primary">
                            {country.leader.finalScore}/100
                          </p>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
