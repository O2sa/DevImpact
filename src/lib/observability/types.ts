import type { RateLimitSnapshot } from "@/lib/github/github-graphql-client";

export type CategorizedErrorCode =
  | "RATE_LIMITED"
  | "TEMPORARY_THROTTLE"
  | "GITHUB_TIMEOUT"
  | "GITHUB_RESOURCE_LIMIT"
  | "GITHUB_AUTH"
  | "GITHUB_NOT_FOUND"
  | "GITHUB_NETWORK"
  | "GITHUB_UNKNOWN"
  | "PARTIAL_FETCH_USER"
  | "PARTIAL_FETCH_PULL_REQUESTS"
  | "PARTIAL_FETCH_ISSUES"
  | "PARTIAL_FETCH_DISCUSSIONS"
  | "STALE_GITHUB_FALLBACK"
  | "DB_CONNECTION_ERROR"
  | "DB_QUERY_TIMEOUT"
  | "DB_QUERY_ERROR"
  | "DB_POOL_ERROR"
  | "CACHE_READ_ERROR"
  | "CACHE_WRITE_ERROR"
  | "LEADERBOARD_SOURCE_ERROR"
  | "VALIDATION_ERROR"
  | "UNEXPECTED_ERROR";

export type ErrorSource = "api" | "ssr" | "cron" | "db" | "cache" | "github";

export type ErrorStage =
  | "user_profile"
  | "pull_requests"
  | "issues"
  | "discussions"
  | "stale_fallback"
  | "db_read"
  | "db_write"
  | "db_query"
  | "db_pool"
  | "cache_read"
  | "cache_write"
  | "source_yaml"
  | "scoring"
  | "compare"
  | "leaderboard"
  | "unknown";

export type ErrorSeverity = "warn" | "error";

export type ErrorTarget = {
  username?: string;
  usernames?: string[];
  country?: string;
};

export type CategorizedRateLimit = RateLimitSnapshot & {
  retryAfterSeconds?: number;
};

export type ClassifyErrorContext = {
  source: ErrorSource;
  routeOrJob: string;
  stage?: ErrorStage;
  requestId?: string;
  runId?: string;
  target?: ErrorTarget;
  severity?: ErrorSeverity;
  httpStatus?: number;
  context?: Record<string, unknown>;
};

export type CategorizedError = {
  fingerprint: string;
  code: CategorizedErrorCode;
  severity: ErrorSeverity;
  source: ErrorSource;
  stage: ErrorStage;
  routeOrJob: string;
  message: string;
  requestId?: string;
  runId?: string;
  target?: ErrorTarget;
  rateLimit?: CategorizedRateLimit;
  pgCode?: string;
  httpStatus?: number;
  stack?: string;
  context?: Record<string, unknown>;
  occurredAt: string;
};

export interface LogSink {
  readonly name: string;
  writeError(event: CategorizedError): Promise<void> | void;
}
