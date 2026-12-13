"use client";

import { ArrowLeft, ArrowRight, Check, Link2 } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslation } from "@/components/providers/language-provider";
import { Avatar } from "@/components/ui/avatar";
import { Link } from "@/components/ui/link";
import { useClipboardCopy } from "@/hooks";
import type { AboutContributor } from "./contributors";

export const ABOUT_SECTION_IDS = {
  why: "why-devimpact",
  goals: "goals",
  values: "values",
  openSource: "open-source",
  contributors: "contributors",
} as const;

type TopicHeadingProps = {
  id: string;
  title: string;
};

function TopicHeading({ id, title }: TopicHeadingProps) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const { copied, copy } = useClipboardCopy();

  const handleCopy = () => {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    void copy(`${origin}${pathname}#${id}`);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-2xl font-semibold tracking-tight text-foreground">
        <a href={`#${id}`} className="transition-colors hover:text-primary">
          {title}
        </a>
      </h2>

      <button
        type="button"
        onClick={handleCopy}
        aria-label={`${t("about.copyAnchor")}: ${title}`}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border/70 px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            <span>{t("about.copiedAnchor")}</span>
          </>
        ) : (
          <>
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("about.copyAnchor")}</span>
          </>
        )}
      </button>
    </div>
  );
}

type AboutPageClientProps = {
  contributors?: AboutContributor[];
};

export function AboutPageClient({ contributors = [] }: AboutPageClientProps) {
  const { t } = useTranslation();
  const githubRepoUrl = (
    process.env.NEXT_PUBLIC_GITHUB_REPO_URL || "https://github.com/O2sa/DevImpact"
  ).replace(/\/$/, "");

  const tocItems = [
    { id: ABOUT_SECTION_IDS.why, label: t("about.why.title") },
    { id: ABOUT_SECTION_IDS.goals, label: t("about.goals.title") },
    { id: ABOUT_SECTION_IDS.values, label: t("about.values.title") },
    { id: ABOUT_SECTION_IDS.openSource, label: t("about.openSource.title") },
    { id: ABOUT_SECTION_IDS.contributors, label: t("about.contributors.title") },
  ];

  const goalItems = [
    t("about.goals.item1"),
    t("about.goals.item2"),
    t("about.goals.item3"),
    t("about.goals.item4"),
  ];

  const valueItems = [
    { term: t("about.values.quality.term"), desc: t("about.values.quality.desc") },
    { term: t("about.values.external.term"), desc: t("about.values.external.desc") },
    { term: t("about.values.fairness.term"), desc: t("about.values.fairness.desc") },
    { term: t("about.values.transparency.term"), desc: t("about.values.transparency.desc") },
  ];

  return (
    <article className="mx-auto w-full max-w-4xl flex-1 px-4 py-10">
      <div className="mb-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
          <span>{t("about.back")}</span>
        </Link>
      </div>

      <header className="space-y-4 border-b border-border/80 pb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">
          {t("about.eyebrow")}
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          {t("about.title")}
        </h1>
        <p className="text-base leading-7 text-muted-foreground">{t("about.lead")}</p>

        <nav aria-label={t("about.toc.label")} className="pt-2">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground/80">
            {t("about.toc.label")}
          </p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {tocItems.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className="font-medium text-foreground/85 underline-offset-4 transition-colors hover:text-primary hover:underline"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <div className="divide-y divide-border/70">
        <section id={ABOUT_SECTION_IDS.why} className="scroll-mt-28 space-y-4 py-10">
          <TopicHeading id={ABOUT_SECTION_IDS.why} title={t("about.why.title")} />
          <p className="text-base leading-7 text-muted-foreground">{t("about.why.p1")}</p>
          <blockquote className="border-s-2 border-primary/70 ps-4 text-lg font-medium italic text-foreground">
            “{t("about.why.quote")}”
          </blockquote>
          <p className="text-base leading-7 text-muted-foreground">{t("about.why.p2")}</p>
        </section>

        <section id={ABOUT_SECTION_IDS.goals} className="scroll-mt-28 space-y-4 py-10">
          <TopicHeading id={ABOUT_SECTION_IDS.goals} title={t("about.goals.title")} />
          <p className="text-base leading-7 text-muted-foreground">{t("about.goals.intro")}</p>
          <ol className="list-decimal space-y-3 ps-5 text-base leading-7 text-muted-foreground marker:font-semibold marker:text-primary">
            {goalItems.map((goal, index) => (
              <li key={index} className="ps-1">
                {goal}
              </li>
            ))}
          </ol>
        </section>

        <section id={ABOUT_SECTION_IDS.values} className="scroll-mt-28 space-y-5 py-10">
          <TopicHeading id={ABOUT_SECTION_IDS.values} title={t("about.values.title")} />
          <p className="text-base leading-7 text-muted-foreground">{t("about.values.intro")}</p>
          <dl className="space-y-5 border-s border-border ps-5">
            {valueItems.map((item) => (
              <div key={item.term} className="space-y-1">
                <dt className="text-base font-semibold text-foreground">{item.term}</dt>
                <dd className="text-sm leading-6 text-muted-foreground">{item.desc}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id={ABOUT_SECTION_IDS.openSource} className="scroll-mt-28 space-y-5 py-10">
          <TopicHeading id={ABOUT_SECTION_IDS.openSource} title={t("about.openSource.title")} />
          <p className="text-base leading-7 text-muted-foreground">{t("about.openSource.p1")}</p>
          <p className="text-base leading-7 text-muted-foreground">{t("about.openSource.p2")}</p>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-2 text-sm font-semibold">
            <Link
              href="/compare"
              className="inline-flex items-center gap-1.5 text-primary underline-offset-4 hover:underline"
            >
              <span>{t("about.cta.compare")}</span>
              <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
            </Link>
            <Link
              href="/leaderboard"
              className="inline-flex items-center gap-1.5 text-foreground/85 underline-offset-4 hover:text-primary hover:underline"
            >
              <span>{t("about.cta.leaderboard")}</span>
            </Link>
            <Link
              href="/scoring-methodology"
              className="inline-flex items-center gap-1.5 text-foreground/85 underline-offset-4 hover:text-primary hover:underline"
            >
              <span>{t("about.cta.methodology")}</span>
            </Link>
            <a
              href={githubRepoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-foreground/85 underline-offset-4 hover:text-primary hover:underline"
            >
              <span>{t("about.cta.github")}</span>
            </a>
          </div>
        </section>

        <section id={ABOUT_SECTION_IDS.contributors} className="scroll-mt-28 space-y-5 py-10">
          <TopicHeading id={ABOUT_SECTION_IDS.contributors} title={t("about.contributors.title")} />
          <p className="text-base leading-7 text-muted-foreground">
            {t("about.contributors.intro")}
          </p>

          {contributors.length > 0 ? (
            <ul className="flex flex-wrap gap-3">
              {contributors.map((contributor) => (
                <li key={contributor.login}>
                  <Link
                    href={`/user/${encodeURIComponent(contributor.login)}`}
                    className="inline-flex items-center gap-2.5 rounded-full border border-border/80 bg-background py-1.5 pe-3.5 ps-1.5 text-sm transition-colors hover:border-primary/50 hover:bg-muted/60"
                  >
                    <Avatar src={contributor.avatarUrl} alt={contributor.login} size={28} />
                    <span className="font-medium text-foreground">@{contributor.login}</span>
                    <span className="text-xs text-muted-foreground">
                      {t("about.contributors.commits", { count: contributor.contributions })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}

          <div>
            <a
              href={`${githubRepoUrl}/graphs/contributors`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              {t("about.contributors.viewAll")}
            </a>
          </div>
        </section>
      </div>
    </article>
  );
}
