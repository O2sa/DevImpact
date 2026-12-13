"use client";

import { Suspense, useEffect, useState } from "react";
import { ArrowRight, Scale, Trophy } from "lucide-react";
import { Link } from "@/components/ui/link";
import { useTranslation } from "@/components/providers/language-provider";
import type { HomeObservatoryData } from "../types";
import { HeroCommandDeck } from "./hero-command-deck";
import { HomeLegacyRedirectGuard } from "./home-legacy-redirect-guard";
import { PlatformPulseStrip } from "./platform-pulse-strip";
import { ScoringExplorerSection } from "./scoring-explorer-section";
import { TopCountriesSection } from "./top-countries-section";
import { TopDevelopersSection } from "./top-developers-section";

type HomePageClientProps = {
  data: HomeObservatoryData;
};

export function HomePageClient({ data }: HomePageClientProps) {
  const { t } = useTranslation();
  const [observatoryData, setObservatoryData] = useState(data);
  const [prevData, setPrevData] = useState(data);

  if (data !== prevData) {
    setPrevData(data);
    setObservatoryData(data);
  }

  useEffect(() => {
    if (!observatoryData.isFallback) {
      return;
    }

    const controller = new AbortController();

    void (async () => {
      try {
        const response = await fetch("/api/home-stats", {
          signal: controller.signal,
        });
        if (!response.ok) {
          return;
        }
        const fresh = (await response.json()) as HomeObservatoryData;
        if (!controller.signal.aborted && fresh && fresh.isFallback === false) {
          setObservatoryData(fresh);
        }
      } catch {
        // Ignore abort and transient network errors; fallback UI remains rendered.
      }
    })();

    return () => {
      controller.abort();
    };
  }, [observatoryData.isFallback]);

  return (
    <div className="mx-auto w-full max-w-7xl flex-1 space-y-14 px-4 py-8 sm:space-y-20 sm:py-12">
      <Suspense fallback={null}>
        <HomeLegacyRedirectGuard />
      </Suspense>

      <HeroCommandDeck topDeveloper={observatoryData.topDevelopers[0]} />

      <PlatformPulseStrip pulse={observatoryData.pulse} isFallback={observatoryData.isFallback} />

      <TopDevelopersSection developers={observatoryData.topDevelopers} />

      <TopCountriesSection countries={observatoryData.topCountries} />

      <ScoringExplorerSection />

      {/* Final CTA Band */}
      <section
        aria-labelledby="home-cta-heading"
        className="relative overflow-hidden rounded-3xl border border-primary/25 bg-gradient-to-br from-[#113764]/[0.08] via-card to-[#1EB5EC]/[0.09] px-6 py-10 shadow-sm dark:from-[#113764]/45 dark:via-card dark:to-[#1EB5EC]/15 sm:px-10 sm:py-12"
      >
        <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold tracking-wide text-primary">
              {t("home.cta.eyebrow")}
            </p>
            <h2
              id="home-cta-heading"
              className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              {t("home.cta.title")}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t("home.cta.subtitle")}
            </p>
          </div>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link
              href="/compare"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
            >
              <Scale className="h-4 w-4" aria-hidden="true" />
              <span>{t("home.cta.compareBtn")}</span>
              <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
            </Link>
            <Link
              href="/leaderboard"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-background/90 px-5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
            >
              <Trophy className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>{t("home.cta.leaderboardBtn")}</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
