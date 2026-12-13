// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { createElement, type FunctionComponent, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "@/components/providers/language-provider";
import type { HomeObservatoryData } from "../types";

const mockGetHomeObservatoryData = vi.hoisted(() => vi.fn());

vi.mock("@/features/home/services", async () => {
  const actual = await vi.importActual<typeof import("../services")>("@/features/home/services");
  return {
    ...actual,
    getHomeObservatoryData: mockGetHomeObservatoryData,
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
  }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: ReactNode;
    href: string;
    prefetch?: boolean | "auto" | null;
    [key: string]: unknown;
  }) => {
    const anchorProps = { ...props };
    delete anchorProps.prefetch;
    return createElement("a", { href, ...anchorProps }, children);
  },
}));

vi.mock("@/components/ui/avatar", () => ({
  Avatar: ({ src, alt }: { src?: string | null; alt: string }) =>
    createElement("img", { src: src ?? "", alt }),
}));

import HomePage, { revalidate } from "@/app/[locale]/page";

const SAMPLE_OBSERVATORY_DATA: HomeObservatoryData = {
  pulse: {
    totalDevelopers: 12_500,
    activeCountries: 84,
    trackedCountries: 195,
    avgFinalScore: 50,
    peakFinalScore: 88,
    rawAvgFinalScore: 190,
    rawMaxFinalScore: 1_240,
  },
  topDevelopers: [
    {
      rank: 1,
      username: "torvalds",
      name: "Linus Torvalds",
      avatarUrl: "https://avatars.githubusercontent.com/u/1024025",
      country: "united-states",
      countryTitle: "United States",
      countryCode: "us",
      repoScore: 95,
      prScore: 70,
      contributionScore: 80,
      finalScore: 88,
      rawRepoScore: 800,
      rawPrScore: 220,
      rawContributionScore: 220,
      rawFinalScore: 1_240,
    },
  ],
  topCountries: [
    {
      rank: 1,
      country: "united-states",
      title: "United States",
      countryCode: "us",
      developerCount: 3_400,
      totalScore: 980_000,
      avgFinalScore: 64,
      rawAvgFinalScore: 290,
      rawMaxFinalScore: 1_240,
      leader: {
        username: "torvalds",
        name: "Linus Torvalds",
        avatarUrl: "https://avatars.githubusercontent.com/u/1024025",
        finalScore: 88,
        rawFinalScore: 1_240,
      },
    },
  ],
  generatedAt: "2026-12-10T00:00:00.000Z",
  isFallback: false,
};

type HeaderRule = {
  source: string;
  headers: Array<{ key: string; value: string }>;
};

describe("Root Home Page ISR & 7-day Cloudflare caching", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetHomeObservatoryData.mockResolvedValue(SAMPLE_OBSERVATORY_DATA);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
  });

  test("exports revalidate = 604800 (7 days)", () => {
    expect(revalidate).toBe(604800);
  });

  test("HomePage() renders #legacy-compare-redirect script containing /compare, JSON-LD, and HomePageClient output", async () => {
    const element = await HomePage();

    expect(mockGetHomeObservatoryData).toHaveBeenCalledTimes(1);

    const LocaleWrapper = LanguageProvider as FunctionComponent<{ initialLocale?: "en" | "ar" }>;
    const { container } = render(createElement(LocaleWrapper, { initialLocale: "en" }, element));

    const redirectScript = container.querySelector("script#legacy-compare-redirect");
    expect(redirectScript).not.toBeNull();
    expect(redirectScript?.innerHTML).toContain("/compare");

    const jsonLdScript = container.querySelector('script[type="application/ld+json"]');
    expect(jsonLdScript).not.toBeNull();
    expect(jsonLdScript?.innerHTML).toContain('"WebSite"');
    expect(jsonLdScript?.innerHTML).toContain('"SoftwareApplication"');

    expect(screen.getAllByText(/torvalds/i).length).toBeGreaterThan(0);
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  });

  test("HomePage() passes throwOnError: true in runtime production ISR and omits it during production build", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgres://user:pass@localhost:5432/devimpact");
    vi.stubEnv("NEXT_PHASE", "");

    await HomePage();
    expect(mockGetHomeObservatoryData).toHaveBeenLastCalledWith({ throwOnError: true });

    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    await HomePage();
    const calls = mockGetHomeObservatoryData.mock.calls;
    const lastCallArg = calls[calls.length - 1]?.[0] as { throwOnError?: boolean } | undefined;
    expect(lastCallArg?.throwOnError).not.toBe(true);
  });

  test("next.config.js headers() configures 7-day CDN cache headers only for /en and /ar (not /)", async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const nextConfig = require("../../../../next.config.js") as {
      headers?: () => Promise<HeaderRule[]>;
    };

    expect(typeof nextConfig.headers).toBe("function");
    const rules = await nextConfig.headers!();

    expect(rules.find((entry) => entry.source === "/")).toBeUndefined();

    for (const source of ["/en", "/ar"]) {
      const rule = rules.find((entry) => entry.source === source);
      expect(rule).toBeDefined();

      const cfHeader = rule?.headers.find((h) => h.key === "Cloudflare-CDN-Cache-Control");
      const cdnHeader = rule?.headers.find((h) => h.key === "CDN-Cache-Control");
      const cacheControlHeader = rule?.headers.find((h) => h.key === "Cache-Control");

      expect(cfHeader?.value).toBe("public, max-age=604800, stale-while-revalidate=86400");
      expect(cdnHeader?.value).toBe("public, max-age=604800, stale-while-revalidate=86400");
      expect(cacheControlHeader?.value).toBe(
        "public, max-age=300, s-maxage=604800, stale-while-revalidate=86400",
      );
    }
  });
});
