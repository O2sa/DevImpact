"use client";

import { useRef, useState, type FormEvent } from "react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, ArrowRight, Globe, Scale, Search, Trophy } from "lucide-react";
import { Avatar, Button, Input, Kbd } from "@/components/ui";
import { Link } from "@/components/ui/link";
import { useTranslation } from "@/components/providers/language-provider";
import { COMPARISON_PRESETS } from "@/features/comparison/config/comparison-presets";
import { handleEscapeToClear, useHotkeys } from "@/hooks";
import { cleanGitHubUsername, cn } from "@/utils";
import type { HomeDeveloperEntry } from "../types";

type HeroMode = "inspect" | "compare";

type HeroCommandDeckProps = {
  topDeveloper?: HomeDeveloperEntry;
};

const SPOTLIGHT_SIGNALS = [
  { key: "repoScore", labelKey: "home.topDevelopers.repoShort", barClass: "bg-primary" },
  { key: "prScore", labelKey: "home.topDevelopers.prShort", barClass: "bg-cyan-500" },
  {
    key: "contributionScore",
    labelKey: "home.topDevelopers.communityShort",
    barClass: "bg-amber-500",
  },
] as const;

export function HeroCommandDeck({ topDeveloper }: HeroCommandDeckProps) {
  const { t, locale } = useTranslation();
  const router = useRouter();

  const [mode, setMode] = useState<HeroMode>("inspect");
  const [inspectHandle, setInspectHandle] = useState("");
  const [compareUser1, setCompareUser1] = useState("");
  const [compareUser2, setCompareUser2] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const inspectInputRef = useRef<HTMLInputElement>(null);
  const compareUser1Ref = useRef<HTMLInputElement>(null);
  const compareUser2Ref = useRef<HTMLInputElement>(null);

  const slashTargetsSecond =
    mode === "compare" && Boolean(compareUser1.trim()) && !compareUser2.trim();

  useHotkeys({
    "/": () => {
      if (mode === "inspect") {
        inspectInputRef.current?.focus();
        return;
      }
      (slashTargetsSecond ? compareUser2Ref : compareUser1Ref).current?.focus();
    },
  });

  const switchMode = (nextMode: HeroMode) => {
    setMode(nextMode);
    setValidationError(null);
  };

  const handleInspectSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleaned = cleanGitHubUsername(inspectHandle);
    if (!cleaned) {
      setValidationError(t("home.hero.validationInspectRequired"));
      inspectInputRef.current?.focus();
      return;
    }
    setValidationError(null);
    router.push(`/user/${encodeURIComponent(cleaned)}` as Route);
  };

  const handleCompareSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const user1 = cleanGitHubUsername(compareUser1);
    const user2 = cleanGitHubUsername(compareUser2);

    if (!user1 || !user2) {
      setValidationError(t("home.hero.validationRequired"));
      if (!user1) {
        compareUser1Ref.current?.focus();
      } else {
        compareUser2Ref.current?.focus();
      }
      return;
    }

    if (user1.toLowerCase() === user2.toLowerCase()) {
      setValidationError(t("home.hero.validationSameUser"));
      compareUser2Ref.current?.focus();
      return;
    }

    setValidationError(null);
    router.push(
      `/compare?username=${encodeURIComponent(user1)}&username=${encodeURIComponent(user2)}` as Route,
    );
  };

  const handleSwapUsers = () => {
    setCompareUser1(compareUser2);
    setCompareUser2(compareUser1);
    setValidationError(null);
  };

  const spotlightName = topDeveloper ? topDeveloper.name?.trim() || topDeveloper.username : "";

  return (
    <section
      aria-labelledby="home-hero-heading"
      className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10"
    >
      {/* Left: Editorial Framing + Dual-Mode Command Console */}
      <div className="space-y-6 lg:col-span-7">
        <div className="space-y-3">
          <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-primary">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-[#1EB5EC] to-[#414AED]"
            />
            {t("home.hero.eyebrow")}
          </p>

          <h1
            id="home-hero-heading"
            className="max-w-2xl text-3xl font-bold leading-[1.14] tracking-tight text-foreground sm:text-4xl lg:text-[2.6rem]"
          >
            {t("home.hero.title")}
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
            {t("home.hero.subtitle")}
          </p>
        </div>

        {/* Dual-Mode Action Console */}
        <div className="rounded-2xl border border-border/90 bg-card/90 p-4 shadow-sm backdrop-blur sm:p-5">
          <div
            role="tablist"
            aria-label={t("home.hero.eyebrow")}
            className="inline-flex rounded-xl border border-border/80 bg-muted/60 p-1"
          >
            {(
              [
                { id: "inspect", labelKey: "home.hero.tabInspect", Icon: Search },
                { id: "compare", labelKey: "home.hero.tabCompare", Icon: Scale },
              ] as const
            ).map(({ id, labelKey, Icon }) => {
              const selected = mode === id;
              return (
                <button
                  key={id}
                  id={`hero-tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`hero-panel-${id}`}
                  onClick={() => switchMode(id)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm",
                    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                    "motion-reduce:transition-none",
                    selected
                      ? "bg-background text-foreground shadow-sm ring-1 ring-border/70"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t(labelKey)}</span>
                </button>
              );
            })}
          </div>

          {mode === "inspect" ? (
            <form
              id="hero-panel-inspect"
              role="tabpanel"
              aria-labelledby="hero-tab-inspect"
              onSubmit={handleInspectSubmit}
              className="mt-4 space-y-3"
              noValidate
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="hero-inspect-username"
                  className="block text-xs font-semibold text-muted-foreground"
                >
                  {t("home.hero.inspectLabel")}
                </label>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <div className="relative flex-1">
                    <Input
                      id="hero-inspect-username"
                      ref={inspectInputRef}
                      value={inspectHandle}
                      onChange={(e) => {
                        setInspectHandle(e.target.value);
                        if (validationError) setValidationError(null);
                      }}
                      onKeyDown={(e) => handleEscapeToClear(e, inspectHandle, setInspectHandle)}
                      placeholder={t("home.hero.inspectPlaceholder")}
                      aria-label={t("home.hero.inspectLabel")}
                      aria-invalid={Boolean(validationError)}
                      aria-describedby={
                        validationError ? "hero-console-error" : "hero-inspect-hint"
                      }
                      aria-keyshortcuts="/"
                      className="peer h-11 bg-background/80 pe-10 motion-reduce:transition-none"
                    />
                    <Kbd
                      aria-hidden="true"
                      title={t("shortcut.focusInput")}
                      className="absolute end-3 top-1/2 hidden -translate-y-1/2 peer-focus:hidden sm:inline-flex"
                    >
                      /
                    </Kbd>
                  </div>

                  <Button
                    type="submit"
                    size="md"
                    className="h-11 shrink-0 gap-2 px-5 motion-reduce:transition-none"
                  >
                    <span>{t("home.hero.inspectButton")}</span>
                    <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              {validationError ? (
                <p
                  id="hero-console-error"
                  role="alert"
                  className="text-xs font-medium text-destructive"
                >
                  {validationError}
                </p>
              ) : (
                <p id="hero-inspect-hint" className="text-xs text-muted-foreground">
                  {t("home.hero.inspectHint")}
                </p>
              )}
            </form>
          ) : (
            <form
              id="hero-panel-compare"
              role="tabpanel"
              aria-labelledby="hero-tab-compare"
              onSubmit={handleCompareSubmit}
              className="mt-4 space-y-3"
              noValidate
            >
              <div className="grid grid-cols-1 items-end gap-2.5 sm:grid-cols-[1fr_auto_1fr]">
                <div className="space-y-1.5">
                  <label
                    htmlFor="hero-compare-user1"
                    className="block text-xs font-semibold text-muted-foreground"
                  >
                    {t("form.username1.label")}
                  </label>
                  <Input
                    id="hero-compare-user1"
                    ref={compareUser1Ref}
                    value={compareUser1}
                    onChange={(e) => {
                      setCompareUser1(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    onKeyDown={(e) => handleEscapeToClear(e, compareUser1, setCompareUser1)}
                    placeholder={t("form.username1")}
                    aria-label={t("form.username1.label")}
                    aria-invalid={Boolean(validationError)}
                    aria-describedby={validationError ? "hero-console-error" : undefined}
                    aria-keyshortcuts={slashTargetsSecond ? undefined : "/"}
                    className="h-11 bg-background/80 motion-reduce:transition-none"
                  />
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={handleSwapUsers}
                  aria-label={t("form.swap")}
                  title={t("form.swap")}
                  className="h-11 w-full motion-reduce:transition-none sm:w-11 sm:px-0"
                >
                  <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                </Button>

                <div className="space-y-1.5">
                  <label
                    htmlFor="hero-compare-user2"
                    className="block text-xs font-semibold text-muted-foreground"
                  >
                    {t("form.username2.label")}
                  </label>
                  <Input
                    id="hero-compare-user2"
                    ref={compareUser2Ref}
                    value={compareUser2}
                    onChange={(e) => {
                      setCompareUser2(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    onKeyDown={(e) => handleEscapeToClear(e, compareUser2, setCompareUser2)}
                    placeholder={t("form.username2")}
                    aria-label={t("form.username2.label")}
                    aria-invalid={Boolean(validationError)}
                    aria-describedby={validationError ? "hero-console-error" : undefined}
                    aria-keyshortcuts={slashTargetsSecond ? "/" : undefined}
                    className="h-11 bg-background/80 motion-reduce:transition-none"
                  />
                </div>
              </div>

              {validationError ? (
                <p
                  id="hero-console-error"
                  role="alert"
                  className="text-xs font-medium text-destructive"
                >
                  {validationError}
                </p>
              ) : null}

              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="md"
                  className="h-11 gap-2 px-5 motion-reduce:transition-none"
                >
                  <span>{t("home.hero.compareButton")}</span>
                  <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                </Button>
              </div>
            </form>
          )}
        </div>

        {/* Quick Comparisons */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            {t("home.hero.quickDuelsLabel")}:
          </span>
          {COMPARISON_PRESETS.map((preset) => (
            <Link
              key={preset.labelKey}
              href={
                `/compare?username=${encodeURIComponent(preset.username1)}&username=${encodeURIComponent(preset.username2)}` as Route
              }
              className="inline-flex items-center rounded-full border border-border/80 bg-card/80 px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
            >
              {t(preset.labelKey)}
            </Link>
          ))}
        </div>
      </div>

      {/* Right: Global #1 Spotlight Panel */}
      <aside
        aria-label={t("home.hero.spotlightBadge")}
        className="relative overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-br from-card via-card to-primary/[0.06] p-5 shadow-[0_20px_50px_-24px_rgba(28,79,148,0.25)] dark:to-primary/[0.14] dark:shadow-[0_24px_60px_-24px_rgba(1,255,249,0.16)] sm:p-6 lg:col-span-5"
      >
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#113764] via-[#414AED] to-[#1EB5EC]"
        />

        {topDeveloper ? (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                {t("home.hero.spotlightBadge")}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-cyan-700 dark:text-cyan-300">
                #1 {t("home.hero.spotlightRank")}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3.5">
                <Link
                  href={`/user/${encodeURIComponent(topDeveloper.username)}` as Route}
                  className="group shrink-0 rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Avatar
                    src={topDeveloper.avatarUrl}
                    alt={t("comparison.avatarAlt", { name: spotlightName })}
                    size={56}
                    priority
                    className="ring-2 ring-primary/30 transition-transform duration-200 group-hover:scale-105 motion-reduce:transition-none"
                  />
                </Link>
                <div className="min-w-0 space-y-0.5">
                  <Link
                    href={`/user/${encodeURIComponent(topDeveloper.username)}` as Route}
                    className="block truncate text-lg font-bold text-foreground transition-colors hover:text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none"
                  >
                    {spotlightName}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">@{topDeveloper.username}</p>
                  {topDeveloper.countryTitle ? (
                    <p className="flex items-center gap-1.5 pt-0.5 text-xs text-muted-foreground">
                      {topDeveloper.countryCode ? (
                        <span
                          className={`fi fi-${topDeveloper.countryCode} fis inline-block h-3.5 w-3.5 rounded-sm`}
                          aria-hidden="true"
                        />
                      ) : (
                        <Globe className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span className="truncate">{topDeveloper.countryTitle}</span>
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="shrink-0 text-end">
                <div className="text-3xl font-bold tabular-nums leading-none text-foreground">
                  {topDeveloper.finalScore}
                  <span className="text-sm font-medium text-muted-foreground">/100</span>
                </div>
                <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                  {t("home.topDevelopers.rawLabel")}:{" "}
                  {topDeveloper.rawFinalScore.toLocaleString(locale)}
                </p>
              </div>
            </div>

            {/* Signal Breakdown */}
            <div className="space-y-2.5 border-t border-border/70 pt-4">
              {SPOTLIGHT_SIGNALS.map(({ key, labelKey, barClass }) => {
                const value = Math.max(0, Math.min(100, topDeveloper[key]));
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-muted-foreground">{t(labelKey)}</span>
                      <span className="font-semibold tabular-nums text-foreground">{value}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all motion-reduce:transition-none",
                          barClass,
                        )}
                        style={{ width: `${value}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Actions */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Link
                href={`/user/${encodeURIComponent(topDeveloper.username)}` as Route}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none sm:text-sm"
              >
                {t("home.hero.spotlightProfileBtn")}
              </Link>
              <Link
                href={`/compare?user1=${encodeURIComponent(topDeveloper.username)}` as Route}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-background/80 px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none sm:text-sm"
              >
                {t("home.hero.spotlightCompareBtn")}
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              {t("home.hero.spotlightBadge")}
            </span>
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold text-foreground">
                {t("home.hero.spotlightEmptyTitle")}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("home.hero.spotlightEmptyDesc")}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <Link
                href="/compare"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none sm:text-sm"
              >
                {t("home.hero.spotlightCompareBtn")}
              </Link>
              <Link
                href="/leaderboard"
                className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-background/80 px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none sm:text-sm"
              >
                {t("nav.leaderboard")}
              </Link>
            </div>
          </div>
        )}
      </aside>
    </section>
  );
}
