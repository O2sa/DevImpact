import { calculateUserScore, type CalculateUserScoreResult } from "@/features/scoring";
import { getDatabaseStore } from "@/lib/db";
import { detectCountry } from "@/lib/geo";
import { attachErrorStage, reportServerError } from "@/lib/observability";
import { getGitHubUserStaleDays } from "@/utils/stale";
import type { GitHubUserData } from "@/lib/github";

export type PersistUserOptions = {
  data: GitHubUserData;
  score?: CalculateUserScoreResult;
  selectedLanguages?: string[];
  explicitCountry?: string | null;
  staleDays?: number;
  throwOnError?: boolean;
};

/**
 * Canonical service function to persist user score data to PostgreSQL.
 *
 * Ensures that if selectedLanguages is provided, canonical unfiltered score
 * is always computed and persisted into the database without busting
 * the country leaderboard cache.
 */
export async function persistUserScores({
  data,
  score,
  selectedLanguages = [],
  explicitCountry,
  staleDays,
  throwOnError = false,
}: PersistUserOptions): Promise<void> {
  if (!process.env.DATABASE_URL?.trim()) {
    return;
  }

  const country = explicitCountry !== undefined ? explicitCountry : detectCountry(data.location);
  const resolvedStaleDays = staleDays ?? getGitHubUserStaleDays();

  // Compute canonical unfiltered score if languages were selected or score was omitted
  const canonicalScore =
    selectedLanguages.length > 0 || !score ? calculateUserScore(data, data.login) : score;

  try {
    const db = getDatabaseStore();
    await db.upsertUser({
      username: data.login,
      name: data.name,
      avatarUrl: data.avatarUrl,
      location: data.location,
      country,
      rawData: data,
      scores: canonicalScore,
      repoScore: Math.round(canonicalScore.repoScore),
      prScore: Math.round(canonicalScore.prScore),
      contributionScore: Math.round(canonicalScore.contributionScore),
      finalScore: Math.round(canonicalScore.finalScore),
      staleDays: resolvedStaleDays,
    });
  } catch (err: unknown) {
    const stagedError = attachErrorStage(err, "db_write");
    if (throwOnError) {
      throw stagedError;
    }
    reportServerError(stagedError, {
      source: "db",
      stage: "db_write",
      routeOrJob: "persistUserScores",
      target: {
        username: data.login,
        ...(country ? { country } : {}),
      },
    });
  }
}
