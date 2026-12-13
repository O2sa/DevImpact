/* eslint-disable @typescript-eslint/no-require-imports */
const methodologyDefaults = require("./src/features/scoring/services/methodology-config-defaults.json");

function parsePositiveInt(raw, fallback, maxValue = Number.MAX_SAFE_INTEGER) {
  const trimmed = raw ? String(raw).trim() : "";
  if (!trimmed || !/^\d+$/.test(trimmed)) return fallback;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, maxValue);
}

function parseBooleanFlag(raw) {
  if (raw === undefined) return undefined;
  const normalized = String(raw).trim().toLowerCase();
  if (normalized === "true" || normalized === "1") return true;
  if (normalized === "false" || normalized === "0") return false;
  return undefined;
}

function buildMethodologyConfigJson(env) {
  const enabledFromEnv = parseBooleanFlag(env.REDIS_ENABLED);
  const cacheEnabled = enabledFromEnv ?? Boolean(env.REDIS_URL && env.REDIS_URL.trim());
  const cacheTtlSeconds =
    parsePositiveInt(
      env.REDIS_CACHE_TTL_SECONDS,
      0,
      methodologyDefaults.freshness.cacheTtlSecondsMax,
    ) ||
    parsePositiveInt(
      env.CACHE_TTL_SECONDS,
      methodologyDefaults.freshness.cacheTtlSecondsDefault,
      methodologyDefaults.freshness.cacheTtlSecondsMax,
    );

  return JSON.stringify({
    repoCount: parsePositiveInt(
      env.GITHUB_REPO_COUNT,
      methodologyDefaults.fetch.repoCount.default,
      methodologyDefaults.fetch.repoCount.max,
    ),
    prCount: parsePositiveInt(
      env.GITHUB_PR_COUNT,
      methodologyDefaults.fetch.prCount.default,
      methodologyDefaults.fetch.prCount.max,
    ),
    issueCount: parsePositiveInt(
      env.GITHUB_ISSUE_COUNT,
      methodologyDefaults.fetch.issueCount.default,
      methodologyDefaults.fetch.issueCount.max,
    ),
    discussionCount: parsePositiveInt(
      env.GITHUB_DISCUSSION_COUNT,
      methodologyDefaults.fetch.discussionCount.default,
      methodologyDefaults.fetch.discussionCount.max,
    ),
    userStaleDays: parsePositiveInt(
      env.GITHUB_USER_STALE_DAYS,
      methodologyDefaults.freshness.userStaleDaysDefault,
    ),
    cacheEnabled,
    cacheTtlSeconds,
    leaderboardUserStaleDays: parsePositiveInt(
      env.LEADERBOARD_USER_STALE_DAYS,
      methodologyDefaults.leaderboard.userStaleDaysDefault,
    ),
    countryDisplayLimit: parsePositiveInt(
      env.LEADERBOARD_DISPLAY_LIMIT,
      methodologyDefaults.leaderboard.countryDisplayLimitDefault,
    ),
    worldwideDisplayLimit: parsePositiveInt(
      env.WORLDWIDE_LEADERBOARD_DISPLAY_LIMIT,
      methodologyDefaults.leaderboard.worldwideDisplayLimitDefault,
    ),
  });
}

const HOME_CACHE_HEADERS = [
  {
    key: "Cloudflare-CDN-Cache-Control",
    value: "public, max-age=604800, stale-while-revalidate=86400",
  },
  {
    key: "CDN-Cache-Control",
    value: "public, max-age=604800, stale-while-revalidate=86400",
  },
  {
    key: "Cache-Control",
    value: "public, max-age=300, s-maxage=604800, stale-while-revalidate=86400",
  },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_METHODOLOGY_CONFIG: buildMethodologyConfigJson(process.env),
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
      },
    ],
  },
  async headers() {
    return ["/en", "/ar"].map((source) => ({
      source,
      headers: HOME_CACHE_HEADERS,
    }));
  },
};

module.exports = nextConfig;
