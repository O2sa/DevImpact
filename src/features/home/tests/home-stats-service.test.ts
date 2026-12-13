import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import countries from "@/data/countries.json";

const mocks = vi.hoisted(() => ({
  cacheGet: vi.fn(),
  cacheSet: vi.fn(),
  cacheEnabled: true,
  cacheNamespace: "devimpact:v1",
  getPlatformPulseStats: vi.fn(),
  getTopGlobalDevelopers: vi.fn(),
  getTopCountriesStats: vi.fn(),
  reportServerError: vi.fn(),
}));

vi.mock("@/lib/cache", () => ({
  getCacheConfigFromEnv: () => ({
    enabled: mocks.cacheEnabled,
    namespace: mocks.cacheNamespace,
    ttlSeconds: 604_800,
    connectTimeoutMs: 1_500,
  }),
  createCacheStore: () => ({
    enabled: mocks.cacheEnabled,
    get: mocks.cacheGet,
    set: mocks.cacheSet,
  }),
}));

vi.mock("@/lib/db", () => ({
  getDatabaseStore: () => ({
    getPlatformPulseStats: mocks.getPlatformPulseStats,
    getTopGlobalDevelopers: mocks.getTopGlobalDevelopers,
    getTopCountriesStats: mocks.getTopCountriesStats,
  }),
}));

vi.mock("@/lib/observability", () => ({
  reportServerError: mocks.reportServerError,
}));

import {
  HOME_CACHE_TTL_SECONDS,
  buildHomeObservatoryCacheKey,
  getHomeObservatoryData,
} from "../services/home-stats-service";

const EXPECTED_TRACKED_COUNTRIES = countries.filter((c) => c.slug !== "worldwide").length;

describe("home-stats-service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.cacheEnabled = true;
    mocks.cacheNamespace = "devimpact:v1";
    mocks.cacheGet.mockResolvedValue(undefined);
    mocks.cacheSet.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("exports default HOME_CACHE_TTL_SECONDS = 604800 and builds observatory cache key", () => {
    expect(HOME_CACHE_TTL_SECONDS).toBe(604_800);
    expect(buildHomeObservatoryCacheKey("devimpact:v1")).toBe("devimpact:v1:home:observatory");
    expect(buildHomeObservatoryCacheKey(" custom:ns ")).toBe("custom:ns:home:observatory");
  });

  test("cache miss aggregates DB stats, normalizes scores 0-100, enriches countries, and writes 604800s Redis cache", async () => {
    mocks.getPlatformPulseStats.mockResolvedValueOnce({
      total_developers: 12_500,
      active_countries: 84,
      avg_repo_score: 100,
      avg_pr_score: 300,
      avg_contribution_score: 100,
      avg_final_score: 190,
      max_final_score: 1_240,
    });

    mocks.getTopGlobalDevelopers.mockResolvedValueOnce([
      {
        username: "bob",
        name: null,
        avatar_url: "https://avatars.githubusercontent.com/u/2",
        country: null,
        repo_score: 300,
        pr_score: 100,
        contribution_score: 300,
        final_score: 210,
      },
      {
        username: "alice",
        name: "Alice Dev",
        avatar_url: "https://avatars.githubusercontent.com/u/1",
        country: "egypt",
        repo_score: 100,
        pr_score: 300,
        contribution_score: 100,
        final_score: 190,
      },
    ]);

    mocks.getTopCountriesStats.mockResolvedValueOnce([
      {
        country: "united_states",
        developer_count: 4_200,
        total_score: 882_000,
        avg_repo_score: 300,
        avg_pr_score: 100,
        avg_contribution_score: 300,
        avg_final_score: 210,
        max_final_score: 1_240,
        leader_username: "us_top",
        leader_name: "US Top Dev",
        leader_avatar_url: "https://avatars.githubusercontent.com/u/10",
        leader_repo_score: 300,
        leader_pr_score: 100,
        leader_contribution_score: 300,
        leader_final_score: 210,
      },
      {
        country: "egypt",
        developer_count: 850,
        total_score: 161_500,
        avg_repo_score: 100,
        avg_pr_score: 300,
        avg_contribution_score: 100,
        avg_final_score: 190,
        max_final_score: 760,
        leader_username: "alice",
        leader_name: "Alice Dev",
        leader_avatar_url: "https://avatars.githubusercontent.com/u/1",
        leader_repo_score: 100,
        leader_pr_score: 300,
        leader_contribution_score: 100,
        leader_final_score: 190,
      },
    ]);

    const result = await getHomeObservatoryData();

    expect(mocks.cacheGet).toHaveBeenCalledWith("devimpact:v1:home:observatory");
    expect(mocks.getPlatformPulseStats).toHaveBeenCalledTimes(1);
    expect(mocks.getTopGlobalDevelopers).toHaveBeenCalledWith(10);
    expect(mocks.getTopCountriesStats).toHaveBeenCalledWith(24);

    expect(result.isFallback).toBe(false);
    expect(result.pulse).toEqual({
      totalDevelopers: 12_500,
      activeCountries: 84,
      trackedCountries: EXPECTED_TRACKED_COUNTRIES,
      avgFinalScore: 50,
      peakFinalScore: 53,
      rawAvgFinalScore: 190,
      rawMaxFinalScore: 1_240,
    });

    expect(result.topDevelopers).toEqual([
      {
        rank: 1,
        username: "bob",
        name: null,
        avatarUrl: "https://avatars.githubusercontent.com/u/2",
        country: null,
        countryTitle: null,
        countryCode: null,
        repoScore: 75,
        prScore: 25,
        contributionScore: 75,
        finalScore: 53,
        rawRepoScore: 300,
        rawPrScore: 100,
        rawContributionScore: 300,
        rawFinalScore: 210,
      },
      {
        rank: 2,
        username: "alice",
        name: "Alice Dev",
        avatarUrl: "https://avatars.githubusercontent.com/u/1",
        country: "egypt",
        countryTitle: "Egypt",
        countryCode: "eg",
        repoScore: 50,
        prScore: 50,
        contributionScore: 50,
        finalScore: 50,
        rawRepoScore: 100,
        rawPrScore: 300,
        rawContributionScore: 100,
        rawFinalScore: 190,
      },
    ]);

    expect(result.topCountries).toEqual([
      {
        rank: 1,
        country: "united_states",
        title: "United States",
        countryCode: "us",
        developerCount: 4_200,
        totalScore: 882_000,
        avgFinalScore: 53,
        rawAvgFinalScore: 210,
        rawMaxFinalScore: 1_240,
        leader: {
          username: "us_top",
          name: "US Top Dev",
          avatarUrl: "https://avatars.githubusercontent.com/u/10",
          finalScore: 53,
          rawFinalScore: 210,
        },
      },
      {
        rank: 2,
        country: "egypt",
        title: "Egypt",
        countryCode: "eg",
        developerCount: 850,
        totalScore: 161_500,
        avgFinalScore: 50,
        rawAvgFinalScore: 190,
        rawMaxFinalScore: 760,
        leader: {
          username: "alice",
          name: "Alice Dev",
          avatarUrl: "https://avatars.githubusercontent.com/u/1",
          finalScore: 50,
          rawFinalScore: 190,
        },
      },
    ]);

    expect(mocks.cacheSet).toHaveBeenCalledTimes(1);
    expect(mocks.cacheSet).toHaveBeenCalledWith("devimpact:v1:home:observatory", result, 604_800);
  });

  test("uses HOME_CACHE_TTL_SECONDS positive int env override when set", async () => {
    vi.stubEnv("HOME_CACHE_TTL_SECONDS", "3600");

    mocks.getPlatformPulseStats.mockResolvedValueOnce({
      total_developers: 10,
      active_countries: 2,
      avg_repo_score: 0,
      avg_pr_score: 0,
      avg_contribution_score: 0,
      avg_final_score: 0,
      max_final_score: 0,
    });
    mocks.getTopGlobalDevelopers.mockResolvedValueOnce([]);
    mocks.getTopCountriesStats.mockResolvedValueOnce([]);

    const result = await getHomeObservatoryData();

    expect(result.isFallback).toBe(false);
    expect(mocks.cacheSet).toHaveBeenCalledWith("devimpact:v1:home:observatory", result, 3_600);
  });

  test("cache hit short-circuits without querying database or writing cache", async () => {
    const cachedPayload = {
      pulse: {
        totalDevelopers: 500,
        activeCountries: 20,
        trackedCountries: EXPECTED_TRACKED_COUNTRIES,
        avgFinalScore: 62,
        peakFinalScore: 88,
        rawAvgFinalScore: 240,
        rawMaxFinalScore: 980,
      },
      topDevelopers: [],
      topCountries: [],
      generatedAt: "2026-12-08T01:00:00.000Z",
      isFallback: false,
    };

    mocks.cacheGet.mockResolvedValueOnce(cachedPayload);

    const result = await getHomeObservatoryData();

    expect(result).toEqual(cachedPayload);
    expect(mocks.getPlatformPulseStats).not.toHaveBeenCalled();
    expect(mocks.getTopGlobalDevelopers).not.toHaveBeenCalled();
    expect(mocks.getTopCountriesStats).not.toHaveBeenCalled();
    expect(mocks.cacheSet).not.toHaveBeenCalled();
  });

  test("DB failure returns graceful fallback with isFallback=true and does not write to Redis", async () => {
    mocks.getPlatformPulseStats.mockRejectedValueOnce(new Error("ECONNREFUSED postgres"));
    mocks.getTopGlobalDevelopers.mockResolvedValueOnce([]);
    mocks.getTopCountriesStats.mockResolvedValueOnce([]);

    const result = await getHomeObservatoryData();

    expect(result.isFallback).toBe(true);
    expect(result.pulse).toEqual({
      totalDevelopers: 0,
      activeCountries: 0,
      trackedCountries: EXPECTED_TRACKED_COUNTRIES,
      avgFinalScore: 0,
      peakFinalScore: 0,
      rawAvgFinalScore: 0,
      rawMaxFinalScore: 0,
    });
    expect(result.topDevelopers).toEqual([]);
    expect(result.topCountries).toEqual([]);
    expect(mocks.cacheSet).not.toHaveBeenCalled();
    expect(mocks.reportServerError).toHaveBeenCalledTimes(1);
  });

  test("throwOnError: true re-throws DB errors after reporting without caching fallback", async () => {
    mocks.getPlatformPulseStats.mockRejectedValueOnce(new Error("ECONNREFUSED postgres"));
    mocks.getTopGlobalDevelopers.mockResolvedValueOnce([]);
    mocks.getTopCountriesStats.mockResolvedValueOnce([]);

    await expect(getHomeObservatoryData({ throwOnError: true })).rejects.toThrow(
      "ECONNREFUSED postgres",
    );

    expect(mocks.reportServerError).toHaveBeenCalledTimes(1);
    expect(mocks.cacheSet).not.toHaveBeenCalled();
  });

  test("computes pulse.peakFinalScore as true normalized maximum even when rank #2 normalizes higher than rank #1", async () => {
    mocks.getPlatformPulseStats.mockResolvedValueOnce({
      total_developers: 2,
      active_countries: 1,
      avg_repo_score: 1150,
      avg_pr_score: 450,
      avg_contribution_score: 150,
      avg_final_score: 735,
      max_final_score: 900,
    });

    // Ordered descending by raw final_score (realistic SQL ORDER BY final_score DESC):
    // #1 skewed: raw final = 2000*0.45 = 900 -> normalized = round((100*2000/2100)*0.45) = 43
    // #2 balanced: raw final = 300*0.45 + 900*0.45 + 300*0.10 = 570 -> normalized = 75
    mocks.getTopGlobalDevelopers.mockResolvedValueOnce([
      {
        username: "skewed",
        name: "Skewed Dev",
        avatar_url: "https://avatars.githubusercontent.com/u/101",
        country: "united-states",
        repo_score: 2000,
        pr_score: 0,
        contribution_score: 0,
        final_score: 900,
      },
      {
        username: "balanced",
        name: "Balanced Dev",
        avatar_url: "https://avatars.githubusercontent.com/u/102",
        country: "egypt",
        repo_score: 300,
        pr_score: 900,
        contribution_score: 300,
        final_score: 570,
      },
    ]);
    mocks.getTopCountriesStats.mockResolvedValueOnce([]);

    const result = await getHomeObservatoryData();

    expect(result.topDevelopers[0]?.username).toBe("skewed");
    expect(result.topDevelopers[0]?.finalScore).toBe(43);
    expect(result.topDevelopers[1]?.username).toBe("balanced");
    expect(result.topDevelopers[1]?.finalScore).toBe(75);
    expect(result.pulse.peakFinalScore).toBe(75);
    expect(result.pulse.rawMaxFinalScore).toBe(900);
  });
});
