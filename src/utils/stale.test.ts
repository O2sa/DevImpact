import { afterEach, describe, expect, test, vi } from "vitest";
import {
  DEFAULT_GITHUB_USER_STALE_DAYS,
  MS_PER_DAY,
  getGitHubUserStaleDays,
  getPositiveEnvInt,
  isUserDataFresh,
} from "./stale";

describe("stale calculation utilities", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("getGitHubUserStaleDays defaults to 14 and parses positive integers", () => {
    vi.stubEnv("GITHUB_USER_STALE_DAYS", "");
    expect(getGitHubUserStaleDays()).toBe(DEFAULT_GITHUB_USER_STALE_DAYS);

    vi.stubEnv("GITHUB_USER_STALE_DAYS", "7");
    expect(getGitHubUserStaleDays()).toBe(7);

    vi.stubEnv("GITHUB_USER_STALE_DAYS", "0");
    expect(getGitHubUserStaleDays()).toBe(DEFAULT_GITHUB_USER_STALE_DAYS);

    vi.stubEnv("GITHUB_USER_STALE_DAYS", "-5");
    expect(getGitHubUserStaleDays()).toBe(DEFAULT_GITHUB_USER_STALE_DAYS);

    vi.stubEnv("GITHUB_USER_STALE_DAYS", "invalid");
    expect(getGitHubUserStaleDays()).toBe(DEFAULT_GITHUB_USER_STALE_DAYS);
  });

  test("getPositiveEnvInt returns fallback for missing or non-positive values", () => {
    vi.stubEnv("CUSTOM_DAYS", "30");
    expect(getPositiveEnvInt("CUSTOM_DAYS", 10)).toBe(30);

    vi.stubEnv("CUSTOM_DAYS", "not-a-number");
    expect(getPositiveEnvInt("CUSTOM_DAYS", 10)).toBe(10);
  });

  test("isUserDataFresh computes freshness from updated_at and GITHUB_USER_STALE_DAYS", () => {
    const now = Date.UTC(2026, 11, 1, 12, 0, 0);
    vi.stubEnv("GITHUB_USER_STALE_DAYS", "10");

    const nineDaysAgo = new Date(now - 9 * MS_PER_DAY);
    const exactTenDaysAgo = new Date(now - 10 * MS_PER_DAY);
    const elevenDaysAgo = new Date(now - 11 * MS_PER_DAY);

    expect(isUserDataFresh(nineDaysAgo, undefined, now)).toBe(true);
    expect(isUserDataFresh(nineDaysAgo.toISOString(), undefined, now)).toBe(true);
    expect(isUserDataFresh(exactTenDaysAgo, undefined, now)).toBe(false);
    expect(isUserDataFresh(elevenDaysAgo, undefined, now)).toBe(false);
  });

  test("isUserDataFresh returns false for null, undefined, or invalid dates", () => {
    expect(isUserDataFresh(null)).toBe(false);
    expect(isUserDataFresh(undefined)).toBe(false);
    expect(isUserDataFresh("not-a-date")).toBe(false);
  });
});
