import { describe, expect, test } from "vitest";
import {
  METHODOLOGY_SECTION_IDS,
  formatCacheDurationDays,
  formatCronSchedule,
  getMethodologyConfig,
} from "../services/methodology-config";

describe("methodology-config", () => {
  test("resolves production defaults when no env vars are set", () => {
    const config = getMethodologyConfig({});

    expect(config.weights).toEqual({
      repoPct: 45,
      prPct: 45,
      contributionPct: 10,
    });
    expect(config.normalizationK).toEqual({
      repo: 100,
      pr: 300,
      contribution: 100,
    });
    expect(config.penalties).toEqual({
      forkKeepPct: 20,
      forkReductionPct: 80,
      topReposFullWeightCount: 5,
      remainingReposWeightPct: 10,
      communityCapPct: 30,
      smallPrLinesThreshold: 5,
      smallPrMultiplierPct: 25,
      largePrLinesThreshold: 5000,
      largePrMultiplierPct: 60,
      zeroCommentMultiplierPct: 20,
      repoActivityDays: [90, 365, 730],
    });
    expect(config.fetchLimits).toEqual({
      repoCount: 50,
      prCount: 300,
      issueCount: 100,
      discussionCount: 50,
    });
    expect(config.freshness).toEqual({
      userStaleDays: 14,
      cacheEnabled: false,
      cacheTtlSeconds: 604800,
      cacheTtlDays: 7,
    });
    expect(config.leaderboard).toEqual({
      cronSchedule: "0 0 * * *",
      userStaleDays: 30,
      seedLimit: 256,
      refreshLimit: 500,
      countryDisplayLimit: 500,
      worldwideDisplayLimit: 100,
    });
  });

  test("applies env overrides with service-matching bounds and fallbacks", () => {
    const config = getMethodologyConfig({
      GITHUB_REPO_COUNT: "999",
      GITHUB_PR_COUNT: "120",
      GITHUB_ISSUE_COUNT: "-5",
      GITHUB_DISCUSSION_COUNT: "25",
      GITHUB_USER_STALE_DAYS: "7",
      REDIS_ENABLED: "true",
      REDIS_CACHE_TTL_SECONDS: "172800",
      LEADERBOARD_CRON_SCHEDULE: "0 17 * * *",
      LEADERBOARD_USER_STALE_DAYS: "21",
      LEADERBOARD_SEED_LIMIT: "128",
      LEADERBOARD_REFRESH_LIMIT: "250",
      LEADERBOARD_DISPLAY_LIMIT: "300",
      WORLDWIDE_LEADERBOARD_DISPLAY_LIMIT: "0",
    });

    expect(config.fetchLimits).toEqual({
      repoCount: 100, // clamped to max 100
      prCount: 120,
      issueCount: 100, // invalid negative falls back to default 100
      discussionCount: 25,
    });
    expect(config.freshness).toEqual({
      userStaleDays: 7,
      cacheEnabled: true,
      cacheTtlSeconds: 172800,
      cacheTtlDays: 2,
    });
    expect(config.leaderboard).toEqual({
      cronSchedule: "0 17 * * *",
      userStaleDays: 21,
      seedLimit: 128,
      refreshLimit: 250,
      countryDisplayLimit: 300,
      worldwideDisplayLimit: 100, // 0 falls back to default 100
    });
  });

  test("reads baked NEXT_PUBLIC_METHODOLOGY_CONFIG and ignores secrets", () => {
    const bakedPayload = JSON.stringify({
      repoCount: 30,
      prCount: 80,
      issueCount: 20,
      discussionCount: 10,
      userStaleDays: 10,
      cacheEnabled: true,
      cacheTtlSeconds: 259200,
      leaderboardCronSchedule: "0 6 * * *",
      leaderboardUserStaleDays: 15,
      leaderboardSeedLimit: 200,
      leaderboardRefreshLimit: 400,
      countryDisplayLimit: 350,
      worldwideDisplayLimit: 75,
    });

    const config = getMethodologyConfig({
      NEXT_PUBLIC_METHODOLOGY_CONFIG: bakedPayload,
      GITHUB_TOKEN: "ghp_secret_should_never_appear",
      DATABASE_URL: "postgresql://secret",
      REDIS_URL: "redis://secret",
    });

    expect(config.fetchLimits.repoCount).toBe(30);
    expect(config.freshness.cacheTtlDays).toBe(3);
    expect(config.leaderboard.worldwideDisplayLimit).toBe(75);
    const serialized = JSON.stringify(config);
    expect(serialized).not.toContain("ghp_secret");
    expect(serialized).not.toContain("postgresql://");
    expect(serialized).not.toContain("redis://");
    expect(serialized).not.toContain("GITHUB_REPO_COUNT");
  });

  test("formats cron schedules cleanly in English and Arabic", () => {
    expect(formatCronSchedule("0 0 * * *", "en")).toBe("Daily at 00:00 UTC");
    expect(formatCronSchedule("0 17 * * *", "en")).toBe("Daily at 17:00 UTC");
    expect(formatCronSchedule("0 */6 * * *", "en")).toBe("Every 6 hours (UTC)");
    expect(formatCronSchedule("0 0 * * *", "ar")).toContain("00:00");
    expect(formatCronSchedule("15 4 * * 1", "en")).toBe("Schedule: 15 4 * * 1 (UTC)");
  });

  test("formats cache duration days cleanly", () => {
    expect(formatCacheDurationDays(604800)).toBe(7);
    expect(formatCacheDurationDays(86400)).toBe(1);
    expect(formatCacheDurationDays(3600)).toBe(1);
  });

  test("exports expected anchor section ids", () => {
    expect(METHODOLOGY_SECTION_IDS).toEqual({
      flow: "scoring-flow",
      calculation: "score-calculation",
      penalties: "penalties-caps",
      dataUpdates: "data-updates",
      limits: "freshness-limits",
    });
  });

  test("next.config.js bakes sanitized NEXT_PUBLIC_METHODOLOGY_CONFIG without secrets", async () => {
    const prevRepo = process.env.GITHUB_REPO_COUNT;
    const prevToken = process.env.GITHUB_TOKEN;
    process.env.GITHUB_REPO_COUNT = "42";
    process.env.GITHUB_TOKEN = "super-secret-token";

    try {
      const configPath = require.resolve("../../../../next.config.js");
      delete require.cache[configPath];
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const nextConfig = require("../../../../next.config.js");
      const rawBaked = nextConfig?.env?.NEXT_PUBLIC_METHODOLOGY_CONFIG;
      expect(typeof rawBaked).toBe("string");
      expect(rawBaked).not.toContain("super-secret-token");
      expect(rawBaked).not.toContain("GITHUB_REPO_COUNT");
      const parsed = JSON.parse(rawBaked);
      expect(parsed.repoCount).toBe(42);
    } finally {
      if (prevRepo === undefined) delete process.env.GITHUB_REPO_COUNT;
      else process.env.GITHUB_REPO_COUNT = prevRepo;
      if (prevToken === undefined) delete process.env.GITHUB_TOKEN;
      else process.env.GITHUB_TOKEN = prevToken;
    }
  });
});
