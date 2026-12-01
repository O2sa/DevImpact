import type { CategorizedErrorCode, CategorizedRateLimit, ErrorStage } from "@/lib/observability";

export type CountryInfo = {
  slug: string;
  title: string;
  isoCode?: string;
  keywords?: string[];
};

export type ScoredLeaderboardEntry = {
  username: string;
  name: string | null;
  avatarUrl: string;
  repoScore: number;
  prScore: number;
  contributionScore: number;
  finalScore: number;
  impactRank: number;
};

export type LeaderboardResult = {
  title: string;
  totalFromSource: number;
  scored: ScoredLeaderboardEntry[];
  errors: string[];
};

export type CategorizedCronUserError = {
  username: string;
  part: string;
  code: CategorizedErrorCode;
  stage: ErrorStage;
  reason: string;
  pgCode?: string;
  rateLimit?: CategorizedRateLimit;
};

export type LeaderboardMeta = {
  newUsers: number;
  refreshedUsers: number;
  skippedExisting: number;
  errors: number;
  totalInDb: number;
  failedUsernames?: string[];
  totalFetchTime?: number;
  successfulFetches?: number;
  userFetchErrors?: { username: string; errors: { part: string; reason: string }[] }[];
  categorizedErrors?: CategorizedCronUserError[];
  errorSummary?: Record<string, number>;
};

export type CalculateLeaderboardResponse = LeaderboardResult & {
  _meta: LeaderboardMeta;
};
