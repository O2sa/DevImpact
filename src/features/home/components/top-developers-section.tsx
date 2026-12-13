"use client";

import type { Route } from "next";
import { ArrowRight, Globe, Trophy } from "lucide-react";
import { Avatar } from "@/components/ui";
import { Link } from "@/components/ui/link";
import { useTranslation } from "@/components/providers/language-provider";
import { cn } from "@/utils";
import type { HomeDeveloperEntry } from "../types";

type TopDevelopersSectionProps = {
  developers: HomeDeveloperEntry[];
};

const SIGNAL_SEGMENTS = [
  { key: "repoScore", labelKey: "home.topDevelopers.repoShort", colorClass: "bg-primary" },
  { key: "prScore", labelKey: "home.topDevelopers.prShort", colorClass: "bg-cyan-500" },
  {
    key: "contributionScore",
    labelKey: "home.topDevelopers.communityShort",
    colorClass: "bg-amber-500",
  },
] as const;

function computeSegmentPercentages(
  dev: HomeDeveloperEntry,
): Record<(typeof SIGNAL_SEGMENTS)[number]["key"], number> {
  const repo = Math.max(0, dev.repoScore);
  const pr = Math.max(0, dev.prScore);
  const contribution = Math.max(0, dev.contributionScore);
  const total = repo + pr + contribution;

  if (total <= 0) {
    return { repoScore: 0, prScore: 0, contributionScore: 0 };
  }

  return {
    repoScore: (repo / total) * 100,
    prScore: (pr / total) * 100,
    contributionScore: (contribution / total) * 100,
  };
}

function SignalSplitBar({
  developer,
  compact = false,
}: {
  developer: HomeDeveloperEntry;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const widths = computeSegmentPercentages(developer);

  return (
    <div className="space-y-1.5">
      <div
        className={cn(
          "flex w-full overflow-hidden rounded-full bg-muted",
          compact ? "h-1.5 min-w-[110px]" : "h-2",
        )}
        role="img"
        aria-label={`${t("home.topDevelopers.repoShort")} ${developer.repoScore}, ${t("home.topDevelopers.prShort")} ${developer.prScore}, ${t("home.topDevelopers.communityShort")} ${developer.contributionScore}`}
      >
        {SIGNAL_SEGMENTS.map(({ key, labelKey, colorClass }) => (
          <div
            key={key}
            className={cn("h-full transition-all motion-reduce:transition-none", colorClass)}
            style={{ width: `${widths[key]}%` }}
            title={`${t(labelKey)}: ${developer[key]}`}
          />
        ))}
      </div>

      {!compact ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          {SIGNAL_SEGMENTS.map(({ key, labelKey, colorClass }) => (
            <span key={key} className="inline-flex items-center gap-1 tabular-nums">
              <span className={cn("h-1.5 w-1.5 rounded-full", colorClass)} aria-hidden="true" />
              <span>{t(labelKey)}</span>
              <span className="font-semibold text-foreground">{developer[key]}</span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function DeveloperActionLinks({
  username,
  displayName,
}: {
  username: string;
  displayName: string;
}) {
  const { t } = useTranslation();
  const encoded = encodeURIComponent(username);

  return (
    <div className="flex items-center gap-2">
      <Link
        href={`/user/${encoded}` as Route}
        aria-label={`${t("home.topDevelopers.profileAction")} @${username} (${displayName})`}
        className="inline-flex h-8 items-center justify-center rounded-lg bg-primary/10 px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
      >
        {t("home.topDevelopers.profileAction")}
      </Link>
      <Link
        href={`/compare?user1=${encoded}` as Route}
        aria-label={`${t("home.topDevelopers.compareAction")} @${username} (${displayName})`}
        className="inline-flex h-8 items-center justify-center rounded-lg border border-border bg-background/80 px-2.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
      >
        {t("home.topDevelopers.compareAction")}
      </Link>
    </div>
  );
}

function getRankBadgeClass(rank: number): string {
  if (rank === 1) {
    return "border-cyan-500/40 bg-cyan-500/15 text-cyan-700 dark:text-cyan-300";
  }
  if (rank === 2) {
    return "border-slate-400/40 bg-slate-500/10 text-slate-700 dark:text-slate-300";
  }
  return "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300";
}

export function TopDevelopersSection({ developers }: TopDevelopersSectionProps) {
  const { t, locale } = useTranslation();
  const topTen = developers.slice(0, 10);
  const podium = topTen.slice(0, 3);
  const ledger = topTen.slice(3, 10);

  return (
    <section aria-labelledby="top-developers-heading" className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold tracking-wide text-primary">
            {t("home.topDevelopers.eyebrow")}
          </p>
          <h2
            id="top-developers-heading"
            className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            {t("home.topDevelopers.title")}
          </h2>
          <p className="max-w-2xl text-sm text-muted-foreground">
            {t("home.topDevelopers.subtitle")}
          </p>
        </div>

        <Link
          href={"/leaderboard/worldwide" as Route}
          className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 transition-colors hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
        >
          <span>{t("home.topDevelopers.viewAll")}</span>
          <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
        </Link>
      </div>

      {topTen.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-10 text-center">
          <Trophy className="mx-auto mb-3 h-7 w-7 text-muted-foreground/70" aria-hidden="true" />
          <h3 className="text-base font-semibold text-foreground">
            {t("home.topDevelopers.emptyTitle")}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {t("home.topDevelopers.emptyDesc")}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Ranks #1-#3 Podium */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {podium.map((dev) => {
              const displayName = dev.name?.trim() || dev.username;
              const isLeader = dev.rank === 1;
              const profileHref = `/user/${encodeURIComponent(dev.username)}` as Route;

              return (
                <article
                  key={dev.username}
                  className={cn(
                    "relative flex flex-col justify-between gap-4 rounded-2xl border bg-card/90 p-5 shadow-sm transition-colors motion-reduce:transition-none",
                    isLeader
                      ? "border-primary/50 bg-gradient-to-b from-primary/[0.07] via-card to-card ring-2 ring-cyan-500/35"
                      : "border-border/80",
                  )}
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums",
                          getRankBadgeClass(dev.rank),
                        )}
                      >
                        #{dev.rank}
                      </span>

                      <div className="text-end">
                        <span
                          className={cn(
                            "font-bold tabular-nums leading-none text-foreground",
                            isLeader ? "text-3xl" : "text-2xl",
                          )}
                        >
                          {dev.finalScore}
                        </span>
                        <span className="text-xs text-muted-foreground">/100</span>
                        <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">
                          {t("home.topDevelopers.rawLabel")}:{" "}
                          {dev.rawFinalScore.toLocaleString(locale)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <Link
                        href={profileHref}
                        className="group shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <Avatar
                          src={dev.avatarUrl}
                          alt={t("comparison.avatarAlt", { name: displayName })}
                          size={48}
                          className="transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none"
                        />
                      </Link>
                      <div className="min-w-0">
                        <Link
                          href={profileHref}
                          className="block truncate text-base font-bold text-foreground transition-colors hover:text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
                        >
                          {displayName}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">@{dev.username}</p>
                        {dev.countryTitle ? (
                          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                            {dev.countryCode ? (
                              <span
                                className={`fi fi-${dev.countryCode} fis inline-block h-3 w-3 rounded-sm`}
                                aria-hidden="true"
                              />
                            ) : (
                              <Globe className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span className="truncate">{dev.countryTitle}</span>
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <SignalSplitBar developer={dev} />
                  </div>

                  <div className="border-t border-border/60 pt-3">
                    <DeveloperActionLinks username={dev.username} displayName={displayName} />
                  </div>
                </article>
              );
            })}
          </div>

          {/* Ranks #4-#10 Ranked Ledger */}
          {ledger.length > 0 ? (
            <div className="overflow-x-auto rounded-2xl border border-border/80 bg-card/85">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border/80 bg-muted/40 text-xs font-semibold text-muted-foreground">
                    <th scope="col" className="px-4 py-3 text-start">
                      {t("home.topDevelopers.rankHeader")}
                    </th>
                    <th scope="col" className="px-4 py-3 text-start">
                      {t("home.topDevelopers.developerHeader")}
                    </th>
                    <th scope="col" className="px-4 py-3 text-start">
                      {t("home.topDevelopers.signalHeader")}
                    </th>
                    <th scope="col" className="px-4 py-3 text-start">
                      {t("home.topDevelopers.scoreHeader")}
                    </th>
                    <th scope="col" className="px-4 py-3 text-end">
                      {t("home.topDevelopers.actionsHeader")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {ledger.map((dev) => {
                    const displayName = dev.name?.trim() || dev.username;
                    const profileHref = `/user/${encodeURIComponent(dev.username)}` as Route;
                    return (
                      <tr
                        key={dev.username}
                        className="transition-colors hover:bg-muted/30 motion-reduce:transition-none"
                      >
                        <td className="px-4 py-3 font-bold tabular-nums text-muted-foreground">
                          #{dev.rank}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <Link
                              href={profileHref}
                              className="group shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                            >
                              <Avatar
                                src={dev.avatarUrl}
                                alt={t("comparison.avatarAlt", { name: displayName })}
                                size={34}
                                className="transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none"
                              />
                            </Link>
                            <div className="min-w-0">
                              <Link
                                href={profileHref}
                                className="block truncate font-semibold text-foreground transition-colors hover:text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
                              >
                                {displayName}
                              </Link>
                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <span className="truncate">@{dev.username}</span>
                                {dev.countryCode ? (
                                  <span
                                    className={`fi fi-${dev.countryCode} fis inline-block h-3 w-3 shrink-0 rounded-sm`}
                                    title={dev.countryTitle ?? undefined}
                                    aria-hidden="true"
                                  />
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <SignalSplitBar developer={dev} compact />
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          <div className="font-bold text-foreground">
                            {dev.finalScore}
                            <span className="text-xs font-normal text-muted-foreground">/100</span>
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {t("home.topDevelopers.rawLabel")}:{" "}
                            {dev.rawFinalScore.toLocaleString(locale)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end">
                            <DeveloperActionLinks
                              username={dev.username}
                              displayName={displayName}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
