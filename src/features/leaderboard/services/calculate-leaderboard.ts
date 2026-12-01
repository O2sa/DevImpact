import yaml from "js-yaml";
import { getUserData } from "@/lib/github";
import { calculateUserScore } from "@/features/scoring";
import { persistUserScores } from "@/features/developer/services";
import { createCacheStore, getCacheConfigFromEnv } from "@/lib/cache";
import { getDatabaseStore, type DatabaseStore } from "@/lib/db";
import {
  attachErrorStage,
  classifyError,
  classifyPartialFetchPart,
  reportServerError,
  summarizeCategorizedErrors,
} from "@/lib/observability";
import { getPositiveEnvInt, isUserDataFresh } from "@/utils/stale";
import { getDisplayLimit } from "./display-limit";
import { buildLeaderboardCacheKey, mapRowsToScoredLeaderboardEntries } from "./leaderboard-helpers";
import type {
  CalculateLeaderboardResponse,
  CategorizedCronUserError,
  LeaderboardMeta,
  LeaderboardResult,
  ScoredLeaderboardEntry as ScoredEntry,
} from "../types";

// ─── Types ─────────────────────────────────────────────────────────────

type LeaderboardSourceEntry = {
  rank: number;
  name: string;
  login: string;
  avatarUrl: string;
  contributions: number;
};

type LeaderboardSourceYaml = {
  title?: string;
  total_user_count?: number;
  users?: LeaderboardSourceEntry[];
};

export type { CalculateLeaderboardResponse, LeaderboardMeta, LeaderboardResult, ScoredEntry };

// ─── Helpers ────────────────────────────────────────────────────────────

function getStaleDays(): number {
  return getPositiveEnvInt("LEADERBOARD_USER_STALE_DAYS", 30);
}

function getSeedLimit(): number {
  return getPositiveEnvInt("LEADERBOARD_SEED_LIMIT", 256);
}

function getRefreshLimit(): number {
  return getPositiveEnvInt("LEADERBOARD_REFRESH_LIMIT", 500);
}

function getConcurrency(): number {
  return getPositiveEnvInt("LEADERBOARD_CONCURRENCY", 3);
}

async function runConcurrent<T>(
  items: T[],
  concurrency: number,
  task: (item: T) => Promise<void>,
): Promise<void> {
  if (items.length === 0) return;
  const limit = Math.max(1, Math.min(concurrency, items.length));
  let currentIndex = 0;

  const workers = Array.from({ length: limit }, async () => {
    while (currentIndex < items.length) {
      const index = currentIndex++;
      await task(items[index]);
    }
  });

  await Promise.all(workers);
}

function getSourceUrl(country: string): string {
  const template = process.env.LEADERBOARD_SOURCE_URL_TEMPLATE?.trim();
  if (!template) {
    throw new Error("Missing LEADERBOARD_SOURCE_URL_TEMPLATE environment variable");
  }

  return template.replace("{country}", encodeURIComponent(country));
}

// ─── Core logic ─────────────────────────────────────────────────────────

export async function fetchCommittersFromTop(
  country: string,
): Promise<{ title: string; totalFromSource: number; users: LeaderboardSourceEntry[] }> {
  const url = getSourceUrl(country);
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { "User-Agent": "DevImpact-Bot" },
    });
  } catch (err: unknown) {
    throw attachErrorStage(err, "source_yaml");
  }
  if (!res.ok) {
    throw attachErrorStage(
      new Error(`Leaderboard source returned ${res.status} for "${country}"`),
      "source_yaml",
    );
  }
  const text = await res.text();
  const data = yaml.load(text) as LeaderboardSourceYaml;
  if (!data?.users) {
    throw attachErrorStage(
      new Error(`Invalid or empty leaderboard source data for "${country}"`),
      "source_yaml",
    );
  }
  return {
    title: data.title || country,
    totalFromSource: data.total_user_count ?? data.users.length,
    users: data.users,
  };
}

type FetchMetricsEntry = {
  username?: string;
  duration: number;
  errors: { part: string; reason: string }[];
};

function toCategorizedCronError(
  error: unknown,
  part: "seed" | "refresh",
  username: string,
): CategorizedCronUserError {
  const classified = classifyError(error, {
    source: "cron",
    routeOrJob: part === "seed" ? "seedNewUsers" : "refreshStaleUsers",
    target: { username },
  });

  return {
    username,
    part,
    code: classified.code,
    stage: classified.stage,
    reason: classified.message,
    ...(classified.pgCode ? { pgCode: classified.pgCode } : {}),
    ...(classified.rateLimit ? { rateLimit: classified.rateLimit } : {}),
  };
}

export async function seedNewUsers(
  db: DatabaseStore,
  users: LeaderboardSourceEntry[],
  seedLimit: number,
  staleDays: number,
  concurrency: number = getConcurrency(),
): Promise<{
  newUsersCount: number;
  skippedExistingCount: number;
  errors: { username: string; reason: string }[];
  categorizedErrors: CategorizedCronUserError[];
  fetchMetrics: FetchMetricsEntry[];
}> {
  const errors: { username: string; reason: string }[] = [];
  const categorizedErrors: CategorizedCronUserError[] = [];
  let newUsersCount = 0;
  let skippedExistingCount = 0;
  const fetchMetrics: FetchMetricsEntry[] = [];

  const usersToSeed = users.slice(0, seedLimit);
  const existingSet = await db.getExistingUsernames(usersToSeed.map((u) => u.login));

  const usersToFetch: LeaderboardSourceEntry[] = [];
  for (const user of usersToSeed) {
    if (existingSet.has(user.login.toLowerCase())) {
      skippedExistingCount += 1;
    } else {
      usersToFetch.push(user);
    }
  }

  await runConcurrent(usersToFetch, concurrency, async (user) => {
    try {
      const { data, metrics } = await getUserData(user.login, {
        cacheInRedis: false,
        withMetrics: true,
      });
      fetchMetrics.push({ ...metrics, username: user.login });
      const score = calculateUserScore(data, user.login);

      await persistUserScores({
        data,
        score,
        staleDays,
        throwOnError: true,
      });

      newUsersCount += 1;
    } catch (e) {
      const categorized = toCategorizedCronError(e, "seed", user.login);
      categorizedErrors.push(categorized);
      errors.push({ username: user.login, reason: categorized.reason });
    }
  });

  return { newUsersCount, skippedExistingCount, errors, categorizedErrors, fetchMetrics };
}

export async function refreshStaleUsers(
  db: DatabaseStore,
  country: string,
  refreshLimit: number,
  staleDays: number,
  concurrency: number = getConcurrency(),
): Promise<{
  refreshedCount: number;
  errors: { username: string; reason: string }[];
  categorizedErrors: CategorizedCronUserError[];
  fetchMetrics: FetchMetricsEntry[];
}> {
  const errors: { username: string; reason: string }[] = [];
  const categorizedErrors: CategorizedCronUserError[] = [];
  let refreshedCount = 0;
  const fetchMetrics: FetchMetricsEntry[] = [];

  const topUsers = await db.getTopUsers(country, refreshLimit);
  const now = Date.now();
  const staleUsers = topUsers.filter((row) =>
    row.updated_at !== undefined
      ? !isUserDataFresh(row.updated_at, staleDays, now)
      : row.stale_after.getTime() < now,
  );

  await runConcurrent(staleUsers, concurrency, async (row) => {
    try {
      const { data, metrics } = await getUserData(row.username, {
        cacheInRedis: false,
        withMetrics: true,
      });
      fetchMetrics.push({ ...metrics, username: row.username });
      const score = calculateUserScore(data, row.username);

      await persistUserScores({
        data,
        score,
        staleDays,
        throwOnError: true,
      });

      refreshedCount += 1;
    } catch (e) {
      const categorized = toCategorizedCronError(e, "refresh", row.username);
      categorizedErrors.push(categorized);
      errors.push({ username: row.username, reason: categorized.reason });
    }
  });

  return { refreshedCount, errors, categorizedErrors, fetchMetrics };
}

export async function buildLeaderboardResult(
  db: DatabaseStore,
  country: string,
  sourceData: { title: string },
  errors: string[],
): Promise<{ result: LeaderboardResult; meta: LeaderboardMeta }> {
  const allUsers = await db.getLeaderboard(country, getDisplayLimit(country));
  const totalCount = await db.getLeaderboardCount(country);
  const scored = mapRowsToScoredLeaderboardEntries(allUsers);

  const result: LeaderboardResult = {
    title: sourceData.title,
    totalFromSource: totalCount,
    scored,
    errors: [...new Set(errors)],
  };

  const meta: LeaderboardMeta = {
    newUsers: 0,
    refreshedUsers: 0,
    skippedExisting: 0,
    errors: errors.length,
    totalInDb: totalCount,
  };

  return { result, meta };
}

export async function invalidateLeaderboardCache(country: string): Promise<void> {
  try {
    const cacheConfig = getCacheConfigFromEnv();
    const cacheStore = createCacheStore(cacheConfig);
    if (cacheStore.enabled && cacheStore.del) {
      const cacheKey = buildLeaderboardCacheKey(country, cacheConfig.namespace);
      await cacheStore.del(cacheKey);
    }
  } catch (cacheError: unknown) {
    reportServerError(cacheError, {
      source: "cache",
      stage: "cache_write",
      routeOrJob: "invalidateLeaderboardCache",
      target: { country },
    });
  }
}

// ─── Orchestrator ───────────────────────────────────────────────────────

export async function calculateLeaderboard(
  country: string,
  overrides?: {
    seedLimit?: number;
    refreshLimit?: number;
    staleDays?: number;
    displayLimit?: number;
    concurrency?: number;
  },
): Promise<CalculateLeaderboardResponse> {
  const db = getDatabaseStore();

  const staleDays = overrides?.staleDays ?? getStaleDays();
  const seedLimit = overrides?.seedLimit ?? getSeedLimit();
  const refreshLimit = overrides?.refreshLimit ?? getRefreshLimit();
  const concurrency = overrides?.concurrency ?? getConcurrency();

  // 1. Fetch source users
  const sourceData = await fetchCommittersFromTop(country);

  // 2a. Seed new users
  const seedResult = await seedNewUsers(db, sourceData.users, seedLimit, staleDays, concurrency);

  // 2b. Refresh stale users from DB top N
  const refreshResult = await refreshStaleUsers(db, country, refreshLimit, staleDays, concurrency);

  // 3. Build leaderboard result
  const allErrors = [
    ...seedResult.errors.map((e) => e.username),
    ...refreshResult.errors.map((e) => e.username),
  ];
  const { result, meta } = await buildLeaderboardResult(db, country, sourceData, allErrors);

  meta.newUsers = seedResult.newUsersCount;
  meta.refreshedUsers = refreshResult.refreshedCount;
  meta.skippedExisting = seedResult.skippedExistingCount;
  meta.failedUsernames = allErrors;

  const allFetchMetrics = [...seedResult.fetchMetrics, ...refreshResult.fetchMetrics];
  meta.totalFetchTime = allFetchMetrics.reduce((sum, m) => sum + m.duration, 0);
  meta.successfulFetches = allFetchMetrics.filter((m) => m.errors.length === 0).length;

  const userFetchErrors: LeaderboardMeta["userFetchErrors"] = [];
  const categorizedErrors: CategorizedCronUserError[] = [
    ...seedResult.categorizedErrors,
    ...refreshResult.categorizedErrors,
  ];

  seedResult.categorizedErrors.forEach((e) =>
    userFetchErrors.push({
      username: e.username,
      errors: [{ part: `${e.part}:${e.code}:${e.stage}`, reason: e.reason }],
    }),
  );
  refreshResult.categorizedErrors.forEach((e) =>
    userFetchErrors.push({
      username: e.username,
      errors: [{ part: `${e.part}:${e.code}:${e.stage}`, reason: e.reason }],
    }),
  );
  allFetchMetrics.forEach((m) => {
    if (m.errors.length > 0) {
      const username = m.username ?? "unknown";
      userFetchErrors.push({ username, errors: m.errors });
      for (const partial of m.errors) {
        const { code, stage } = classifyPartialFetchPart(partial.part);
        categorizedErrors.push({
          username,
          part: partial.part,
          code,
          stage,
          reason: partial.reason,
        });
      }
    }
  });
  meta.userFetchErrors = userFetchErrors;
  meta.categorizedErrors = categorizedErrors;
  meta.errorSummary = summarizeCategorizedErrors(categorizedErrors);

  // 4. Invalidate Redis cache
  await invalidateLeaderboardCache(country);

  return {
    ...result,
    _meta: meta,
  };
}
