import defaults from "./methodology-config-defaults.json";
import { COMMUNITY_CAP_RATIO, SCORE_NORMALIZATION_K, SCORING_WEIGHTS } from "./scoring-constants";

export const METHODOLOGY_SECTION_IDS = {
  flow: "scoring-flow",
  calculation: "score-calculation",
  penalties: "penalties-caps",
  dataUpdates: "data-updates",
  limits: "freshness-limits",
} as const;

export type BakedOperationalConfig = {
  repoCount: number;
  prCount: number;
  issueCount: number;
  discussionCount: number;
  userStaleDays: number;
  cacheEnabled: boolean;
  cacheTtlSeconds: number;
  leaderboardUserStaleDays: number;
  countryDisplayLimit: number;
  worldwideDisplayLimit: number;
};

export type MethodologyConfig = {
  weights: {
    repoPct: number;
    prPct: number;
    contributionPct: number;
  };
  normalizationK: {
    repo: number;
    pr: number;
    contribution: number;
  };
  penalties: {
    forkKeepPct: number;
    forkReductionPct: number;
    topReposFullWeightCount: number;
    remainingReposWeightPct: number;
    communityCapPct: number;
    smallPrLinesThreshold: number;
    smallPrMultiplierPct: number;
    largePrLinesThreshold: number;
    largePrMultiplierPct: number;
    zeroCommentMultiplierPct: number;
    repoActivityDays: readonly [number, number, number];
  };
  fetchLimits: {
    repoCount: number;
    prCount: number;
    issueCount: number;
    discussionCount: number;
  };
  freshness: {
    userStaleDays: number;
    cacheEnabled: boolean;
    cacheTtlSeconds: number;
    cacheTtlDays: number;
  };
  leaderboard: {
    pageRevalidateHours: number;
    userStaleDays: number;
    countryDisplayLimit: number;
    worldwideDisplayLimit: number;
  };
};

function parsePositiveInt(
  raw: string | undefined,
  fallback: number,
  maxValue = Number.MAX_SAFE_INTEGER,
): number {
  const trimmed = raw?.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) return fallback;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, maxValue);
}

function parseBooleanFlag(raw: string | undefined): boolean | undefined {
  if (raw === undefined) return undefined;
  const normalized = raw.trim().toLowerCase();
  if (normalized === "true" || normalized === "1") return true;
  if (normalized === "false" || normalized === "0") return false;
  return undefined;
}

/** Converts a cache TTL in seconds to whole days (minimum 1 day). */
export function formatCacheDurationDays(ttlSeconds: number): number {
  return Math.max(1, Math.round(ttlSeconds / 86_400));
}

function resolveOperationalFromEnv(
  env: Record<string, string | undefined>,
): BakedOperationalConfig {
  const enabledFromEnv = parseBooleanFlag(env.REDIS_ENABLED);
  const cacheEnabled = enabledFromEnv ?? Boolean(env.REDIS_URL?.trim());
  const cacheTtlSeconds =
    parsePositiveInt(env.REDIS_CACHE_TTL_SECONDS, 0, defaults.freshness.cacheTtlSecondsMax) ||
    parsePositiveInt(
      env.CACHE_TTL_SECONDS,
      defaults.freshness.cacheTtlSecondsDefault,
      defaults.freshness.cacheTtlSecondsMax,
    );

  return {
    repoCount: parsePositiveInt(
      env.GITHUB_REPO_COUNT,
      defaults.fetch.repoCount.default,
      defaults.fetch.repoCount.max,
    ),
    prCount: parsePositiveInt(
      env.GITHUB_PR_COUNT,
      defaults.fetch.prCount.default,
      defaults.fetch.prCount.max,
    ),
    issueCount: parsePositiveInt(
      env.GITHUB_ISSUE_COUNT,
      defaults.fetch.issueCount.default,
      defaults.fetch.issueCount.max,
    ),
    discussionCount: parsePositiveInt(
      env.GITHUB_DISCUSSION_COUNT,
      defaults.fetch.discussionCount.default,
      defaults.fetch.discussionCount.max,
    ),
    userStaleDays: parsePositiveInt(
      env.GITHUB_USER_STALE_DAYS,
      defaults.freshness.userStaleDaysDefault,
    ),
    cacheEnabled,
    cacheTtlSeconds,
    leaderboardUserStaleDays: parsePositiveInt(
      env.LEADERBOARD_USER_STALE_DAYS,
      defaults.leaderboard.userStaleDaysDefault,
    ),
    countryDisplayLimit: parsePositiveInt(
      env.LEADERBOARD_DISPLAY_LIMIT,
      defaults.leaderboard.countryDisplayLimitDefault,
    ),
    worldwideDisplayLimit: parsePositiveInt(
      env.WORLDWIDE_LEADERBOARD_DISPLAY_LIMIT,
      defaults.leaderboard.worldwideDisplayLimitDefault,
    ),
  };
}

function parseBakedConfig(raw: string | undefined): BakedOperationalConfig | null {
  if (!raw?.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<BakedOperationalConfig>;
    if (
      typeof parsed.repoCount === "number" &&
      typeof parsed.prCount === "number" &&
      typeof parsed.issueCount === "number" &&
      typeof parsed.discussionCount === "number" &&
      typeof parsed.userStaleDays === "number" &&
      typeof parsed.cacheEnabled === "boolean" &&
      typeof parsed.cacheTtlSeconds === "number" &&
      typeof parsed.leaderboardUserStaleDays === "number" &&
      typeof parsed.countryDisplayLimit === "number" &&
      typeof parsed.worldwideDisplayLimit === "number"
    ) {
      return parsed as BakedOperationalConfig;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Resolves the sanitized scoring methodology configuration from the build-time baked
 * `NEXT_PUBLIC_METHODOLOGY_CONFIG` snapshot or falls back to runtime environment variables
 * and production defaults without ever exposing secrets or internal env var names.
 */
export function getMethodologyConfig(env?: Record<string, string | undefined>): MethodologyConfig {
  // Read `process.env.NEXT_PUBLIC_METHODOLOGY_CONFIG` directly when no override env is passed
  // so Next.js client bundling can inline the build-time snapshot.
  const rawBaked =
    env !== undefined
      ? env.NEXT_PUBLIC_METHODOLOGY_CONFIG
      : process.env.NEXT_PUBLIC_METHODOLOGY_CONFIG;
  const baked = parseBakedConfig(rawBaked);
  const operational = baked ?? resolveOperationalFromEnv(env ?? process.env);

  return {
    weights: {
      repoPct: Math.round(SCORING_WEIGHTS.repo * 100),
      prPct: Math.round(SCORING_WEIGHTS.pr * 100),
      contributionPct: Math.round(SCORING_WEIGHTS.contribution * 100),
    },
    normalizationK: {
      repo: SCORE_NORMALIZATION_K.repo,
      pr: SCORE_NORMALIZATION_K.pr,
      contribution: SCORE_NORMALIZATION_K.contribution,
    },
    penalties: {
      forkKeepPct: 20,
      forkReductionPct: 80,
      topReposFullWeightCount: 5,
      remainingReposWeightPct: 10,
      communityCapPct: Math.round(COMMUNITY_CAP_RATIO * 100),
      smallPrLinesThreshold: 5,
      smallPrMultiplierPct: 25,
      largePrLinesThreshold: 5000,
      largePrMultiplierPct: 60,
      zeroCommentMultiplierPct: 20,
      repoActivityDays: [90, 365, 730],
    },
    fetchLimits: {
      repoCount: operational.repoCount,
      prCount: operational.prCount,
      issueCount: operational.issueCount,
      discussionCount: operational.discussionCount,
    },
    freshness: {
      userStaleDays: operational.userStaleDays,
      cacheEnabled: operational.cacheEnabled,
      cacheTtlSeconds: operational.cacheTtlSeconds,
      cacheTtlDays: formatCacheDurationDays(operational.cacheTtlSeconds),
    },
    leaderboard: {
      pageRevalidateHours: defaults.leaderboard.pageRevalidateHours,
      userStaleDays: operational.leaderboardUserStaleDays,
      countryDisplayLimit: operational.countryDisplayLimit,
      worldwideDisplayLimit: operational.worldwideDisplayLimit,
    },
  };
}
