import countries from "@/data/countries.json";
import { getCountryInfo } from "@/features/leaderboard/services";
import {
  SCORE_NORMALIZATION_K,
  SCORING_WEIGHTS,
  normalizeScore,
} from "@/features/scoring/services/score-engine";
import { createCacheStore, getCacheConfigFromEnv } from "@/lib/cache";
import { getDatabaseStore } from "@/lib/db";
import { getCountryCode } from "@/lib/geo";
import { reportServerError } from "@/lib/observability";
import type { HomeCountryStat, HomeDeveloperEntry, HomeObservatoryData } from "../types";

export const HOME_CACHE_TTL_SECONDS = 604_800;

const DEFAULT_TOP_DEVELOPERS_LIMIT = 10;
const DEFAULT_TOP_COUNTRIES_LIMIT = 24;

const TRACKED_COUNTRIES_COUNT = (countries as Array<{ slug: string }>).filter(
  (entry) => entry.slug !== "worldwide",
).length;

function getHomeCacheTtlSecondsFromEnv(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.HOME_CACHE_TTL_SECONDS?.trim();
  if (!raw || !/^\d+$/.test(raw)) {
    return HOME_CACHE_TTL_SECONDS;
  }
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    return HOME_CACHE_TTL_SECONDS;
  }
  return parsed;
}

/**
 * Builds the Redis cache key for the home observatory payload under the given namespace.
 */
export function buildHomeObservatoryCacheKey(namespace: string): string {
  const normalizedNamespace = namespace.trim() || "devimpact:v1";
  return `${normalizedNamespace}:home:observatory`;
}

function clampNormalizedScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function computeNormalizedScores(
  rawRepoScore: number,
  rawPrScore: number,
  rawContributionScore: number,
): {
  repoScore: number;
  prScore: number;
  contributionScore: number;
  finalScore: number;
} {
  const normalizedRepo = normalizeScore(rawRepoScore, SCORE_NORMALIZATION_K.repo);
  const normalizedPr = normalizeScore(rawPrScore, SCORE_NORMALIZATION_K.pr);
  const normalizedContribution = normalizeScore(
    rawContributionScore,
    SCORE_NORMALIZATION_K.contribution,
  );
  const normalizedFinal =
    normalizedRepo * SCORING_WEIGHTS.repo +
    normalizedPr * SCORING_WEIGHTS.pr +
    normalizedContribution * SCORING_WEIGHTS.contribution;

  return {
    repoScore: clampNormalizedScore(normalizedRepo),
    prScore: clampNormalizedScore(normalizedPr),
    contributionScore: clampNormalizedScore(normalizedContribution),
    finalScore: clampNormalizedScore(normalizedFinal),
  };
}

function createFallbackObservatoryData(): HomeObservatoryData {
  return {
    pulse: {
      totalDevelopers: 0,
      activeCountries: 0,
      trackedCountries: TRACKED_COUNTRIES_COUNT,
      avgFinalScore: 0,
      peakFinalScore: 0,
      rawAvgFinalScore: 0,
      rawMaxFinalScore: 0,
    },
    topDevelopers: [],
    topCountries: [],
    generatedAt: new Date().toISOString(),
    isFallback: true,
  };
}

/**
 * Fetches and aggregates platform-wide observatory metrics, global top developers,
 * and top country coverage from PostgreSQL with Redis read/write caching and
 * graceful fallback if the database is unreachable.
 */
export async function getHomeObservatoryData(options?: {
  requestId?: string;
  topDevelopersLimit?: number;
  topCountriesLimit?: number;
  throwOnError?: boolean;
}): Promise<HomeObservatoryData> {
  const cacheConfig = getCacheConfigFromEnv();
  const cacheStore = createCacheStore(cacheConfig);
  const cacheKey = buildHomeObservatoryCacheKey(cacheConfig.namespace);
  const requestId = options?.requestId;

  if (cacheStore.enabled) {
    try {
      const cached = await cacheStore.get<HomeObservatoryData>(cacheKey);
      if (cached && !cached.isFallback) {
        return cached;
      }
    } catch (cacheError: unknown) {
      reportServerError(cacheError, {
        source: "cache",
        stage: "cache_read",
        routeOrJob: "getHomeObservatoryData",
        requestId,
      });
    }
  }

  try {
    const db = getDatabaseStore();
    const topDevelopersLimit = options?.topDevelopersLimit ?? DEFAULT_TOP_DEVELOPERS_LIMIT;
    const topCountriesLimit = options?.topCountriesLimit ?? DEFAULT_TOP_COUNTRIES_LIMIT;

    const [pulseRow, topDeveloperRows, topCountryRows] = await Promise.all([
      db.getPlatformPulseStats(),
      db.getTopGlobalDevelopers(topDevelopersLimit),
      db.getTopCountriesStats(topCountriesLimit),
    ]);

    const pulseNormalized = computeNormalizedScores(
      pulseRow.avg_repo_score,
      pulseRow.avg_pr_score,
      pulseRow.avg_contribution_score,
    );

    const topDevelopers: HomeDeveloperEntry[] = topDeveloperRows.map((row, index) => {
      const normalized = computeNormalizedScores(
        row.repo_score,
        row.pr_score,
        row.contribution_score,
      );
      const countrySlug = row.country?.trim() || null;

      return {
        rank: index + 1,
        username: row.username,
        name: row.name,
        avatarUrl: row.avatar_url,
        country: countrySlug,
        countryTitle: countrySlug ? getCountryInfo(countrySlug).title : null,
        countryCode: countrySlug ? getCountryCode(countrySlug) : null,
        repoScore: normalized.repoScore,
        prScore: normalized.prScore,
        contributionScore: normalized.contributionScore,
        finalScore: normalized.finalScore,
        rawRepoScore: Math.round(row.repo_score),
        rawPrScore: Math.round(row.pr_score),
        rawContributionScore: Math.round(row.contribution_score),
        rawFinalScore: Math.round(row.final_score),
      };
    });

    const topCountries: HomeCountryStat[] = topCountryRows.map((row, index) => {
      const normalized = computeNormalizedScores(
        row.avg_repo_score,
        row.avg_pr_score,
        row.avg_contribution_score,
      );
      const leaderNormalized = computeNormalizedScores(
        row.leader_repo_score,
        row.leader_pr_score,
        row.leader_contribution_score,
      );

      return {
        rank: index + 1,
        country: row.country,
        title: getCountryInfo(row.country).title,
        countryCode: getCountryCode(row.country),
        developerCount: row.developer_count,
        totalScore: Math.round(row.total_score),
        avgFinalScore: normalized.finalScore,
        rawAvgFinalScore: Math.round(row.avg_final_score),
        rawMaxFinalScore: Math.round(row.max_final_score),
        leader: {
          username: row.leader_username,
          name: row.leader_name,
          avatarUrl: row.leader_avatar_url,
          finalScore: leaderNormalized.finalScore,
          rawFinalScore: Math.round(row.leader_final_score),
        },
      };
    });

    const result: HomeObservatoryData = {
      pulse: {
        totalDevelopers: pulseRow.total_developers,
        activeCountries: pulseRow.active_countries,
        trackedCountries: TRACKED_COUNTRIES_COUNT,
        avgFinalScore: pulseNormalized.finalScore,
        peakFinalScore: topDevelopers.reduce((max, dev) => Math.max(max, dev.finalScore), 0),
        rawAvgFinalScore: Math.round(pulseRow.avg_final_score),
        rawMaxFinalScore: Math.round(pulseRow.max_final_score),
      },
      topDevelopers,
      topCountries,
      generatedAt: new Date().toISOString(),
      isFallback: false,
    };

    if (cacheStore.enabled) {
      try {
        await cacheStore.set(cacheKey, result, getHomeCacheTtlSecondsFromEnv());
      } catch (cacheWriteError: unknown) {
        reportServerError(cacheWriteError, {
          source: "cache",
          stage: "cache_write",
          routeOrJob: "getHomeObservatoryData",
          requestId,
        });
      }
    }

    return result;
  } catch (dbError: unknown) {
    reportServerError(dbError, {
      source: "db",
      stage: "db_query",
      routeOrJob: "getHomeObservatoryData",
      requestId,
    });
    if (options?.throwOnError) {
      throw dbError;
    }
    return createFallbackObservatoryData();
  }
}
