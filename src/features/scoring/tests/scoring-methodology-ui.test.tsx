// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "@/components/providers/language-provider";
import ScoringMethodologyPage from "@/app/[locale]/scoring-methodology/page";
import { ScoringMethodologyPageClient } from "../components/scoring-methodology-page-client";
import { METHODOLOGY_SECTION_IDS, getMethodologyConfig } from "../services/methodology-config";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/en/scoring-methodology",
}));

describe("ScoringMethodologyPageClient", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    cleanup();
  });

  test("renders all anchored sections with live config numbers and omits cron/seed/refresh internals", () => {
    const config = getMethodologyConfig({
      GITHUB_REPO_COUNT: "77",
      GITHUB_PR_COUNT: "222",
      GITHUB_ISSUE_COUNT: "44",
      GITHUB_DISCUSSION_COUNT: "19",
      GITHUB_USER_STALE_DAYS: "9",
      REDIS_ENABLED: "true",
      REDIS_CACHE_TTL_SECONDS: "432000",
      LEADERBOARD_CRON_SCHEDULE: "0 17 * * *",
      LEADERBOARD_USER_STALE_DAYS: "25",
      LEADERBOARD_SEED_LIMIT: "180",
      LEADERBOARD_REFRESH_LIMIT: "320",
      LEADERBOARD_DISPLAY_LIMIT: "450",
      WORLDWIDE_LEADERBOARD_DISPLAY_LIMIT: "85",
    });

    const { container } = render(
      <LanguageProvider initialLocale="en">
        <ScoringMethodologyPageClient config={config} />
      </LanguageProvider>,
    );

    // Check section anchors exist
    for (const id of Object.values(METHODOLOGY_SECTION_IDS)) {
      expect(container.querySelector(`#${id}`)).not.toBeNull();
    }

    const text = container.textContent ?? "";
    // Live baked numbers present
    expect(text).toContain("77");
    expect(text).toContain("222");
    expect(text).toContain("44");
    expect(text).toContain("19");
    expect(text).toContain("9 days");
    expect(text).toContain("5 days");
    expect(text).toContain("every 1 hour");
    expect(text).toContain("25 days");
    expect(text).toContain("450");
    expect(text).toContain("85");

    // Cron schedule and worker seed/refresh counts must not appear
    expect(text).not.toContain("17:00 UTC");
    expect(text).not.toContain("00:00 UTC");
    expect(text).not.toContain("180");
    expect(text).not.toContain("320");

    // Internal env var names must never appear
    expect(text).not.toContain("GITHUB_REPO_COUNT");
    expect(text).not.toContain("REDIS_CACHE_TTL_SECONDS");
    expect(text).not.toContain("LEADERBOARD_CRON_SCHEDULE");
    expect(text).not.toContain("WORLDWIDE_LEADERBOARD_DISPLAY_LIMIT");
  });

  test("renders cache-disabled explanation when caching is turned off", () => {
    const config = getMethodologyConfig({
      GITHUB_USER_STALE_DAYS: "12",
      REDIS_ENABLED: "false",
    });

    const { container } = render(
      <LanguageProvider initialLocale="en">
        <ScoringMethodologyPageClient config={config} />
      </LanguageProvider>,
    );

    const text = container.textContent ?? "";
    expect(text).toContain("Response caching is currently disabled");
    expect(text).toContain("12 days");
  });

  test("copy link button copies section anchor URL", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    const config = getMethodologyConfig({});
    render(
      <LanguageProvider initialLocale="en">
        <ScoringMethodologyPageClient config={config} />
      </LanguageProvider>,
    );

    const copyButtons = screen.getAllByRole("button", { name: /copy link/i });
    expect(copyButtons.length).toBeGreaterThanOrEqual(3);

    fireEvent.click(copyButtons[0]);
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toMatch(/\/en\/scoring-methodology#/);

    await waitFor(() => {
      expect(screen.getByText("Copied!")).toBeInTheDocument();
    });
  });

  test("page renders dynamic FAQ JSON-LD with active config values and no cron/seed internals", () => {
    vi.stubEnv("NEXT_PUBLIC_METHODOLOGY_CONFIG", "");
    vi.stubEnv("GITHUB_REPO_COUNT", "64");
    vi.stubEnv("GITHUB_USER_STALE_DAYS", "11");
    vi.stubEnv("REDIS_ENABLED", "true");
    vi.stubEnv("REDIS_CACHE_TTL_SECONDS", "259200");
    vi.stubEnv("LEADERBOARD_USER_STALE_DAYS", "20");

    const { container } = render(
      <LanguageProvider initialLocale="en">
        <ScoringMethodologyPage />
      </LanguageProvider>,
    );

    const script = container.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();

    const jsonText = script?.textContent ?? "";
    const parsed = JSON.parse(jsonText) as {
      "@type": string;
      mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
    };

    expect(parsed["@type"]).toBe("FAQPage");
    const combinedAnswers = parsed.mainEntity.map((q) => q.acceptedAnswer.text).join(" ");
    expect(combinedAnswers).toContain("0.45");
    expect(combinedAnswers).toContain("64");
    expect(combinedAnswers).toContain("11 days");
    expect(combinedAnswers).toContain("3-day response caching");
    expect(combinedAnswers).toContain("every 1 hour");
    expect(combinedAnswers).toContain("20 days");
    expect(combinedAnswers).not.toContain("UTC");
    expect(combinedAnswers).not.toContain("GITHUB_REPO_COUNT");
    expect(combinedAnswers).not.toContain("LEADERBOARD_CRON_SCHEDULE");
  });

  test("ScoringMethodologyFlow uses natural responsive layout instead of fixed-aspect absolute boxes", () => {
    const config = getMethodologyConfig({});
    const { container } = render(
      <LanguageProvider initialLocale="en">
        <ScoringMethodologyPageClient config={config} />
      </LanguageProvider>,
    );

    const flowSection = container.querySelector(`#${METHODOLOGY_SECTION_IDS.flow}`);
    expect(flowSection).not.toBeNull();

    // Must not use fixed aspect-ratio paddingBottom or absolute percentage-height boxes that clip on mobile
    expect(flowSection?.querySelector('[style*="padding-bottom"]')).toBeNull();
    expect(flowSection?.querySelector('[style*="height:"]')).toBeNull();

    // All 7 steps should render visibly without line-clamp truncation
    for (let i = 1; i <= 7; i += 1) {
      expect(screen.getByText(`Step ${i}`)).toBeInTheDocument();
    }
    expect(flowSection?.querySelector(".line-clamp-2")).toBeNull();
  });
});
