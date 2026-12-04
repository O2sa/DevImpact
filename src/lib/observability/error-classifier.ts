import { createHash } from "node:crypto";
import { GitHubApiError, type GitHubErrorKind } from "@/lib/github/github-graphql-client";
import type {
  CategorizedError,
  CategorizedErrorCode,
  CategorizedRateLimit,
  ClassifyErrorContext,
  ErrorSeverity,
  ErrorStage,
  ErrorTarget,
} from "./types";

const errorStageRegistry = new WeakMap<object, ErrorStage>();

const DB_CONNECTION_CODES = new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "ECONNRESET",
  "ETIMEDOUT",
  "EAI_AGAIN",
  "EHOSTUNREACH",
  "57P01",
  "57P02",
  "57P03",
  "08000",
  "08001",
  "08003",
  "08004",
  "08006",
]);

const DB_TIMEOUT_CODES = new Set(["57014", "QUERY_TIMEOUT"]);

/**
 * Attaches a logical execution stage to a thrown error object without mutating
 * its prototype, class identity, or enumerable properties.
 */
export function attachErrorStage<T>(error: T, stage: ErrorStage): T {
  if (error !== null && typeof error === "object") {
    errorStageRegistry.set(error, stage);
  }
  return error;
}

export function getAttachedErrorStage(error: unknown): ErrorStage | undefined {
  if (error !== null && typeof error === "object") {
    return errorStageRegistry.get(error);
  }
  return undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function unwrapError(error: unknown): {
  innerError: unknown;
  wrappedUsername?: string;
  attachedStage?: ErrorStage;
} {
  let current: unknown = error;
  let wrappedUsername: string | undefined;
  let attachedStage = getAttachedErrorStage(current);

  // Unwrap UserFetchError-shaped wrappers safely without importing feature services
  for (let depth = 0; depth < 3; depth += 1) {
    if (!isRecord(current) || !("causeError" in current)) {
      break;
    }

    if (typeof current.username === "string" && current.username.trim() && !wrappedUsername) {
      wrappedUsername = current.username.trim();
    }

    current = current.causeError;
    attachedStage = attachedStage ?? getAttachedErrorStage(current);
  }

  return { innerError: current, wrappedUsername, attachedStage };
}

function mapGitHubKindToCode(kind: GitHubErrorKind): CategorizedErrorCode {
  switch (kind) {
    case "PRIMARY_RATE_LIMIT":
      return "RATE_LIMITED";
    case "SECONDARY_RATE_LIMIT":
      return "TEMPORARY_THROTTLE";
    case "TIMEOUT":
      return "GITHUB_TIMEOUT";
    case "RESOURCE_LIMIT":
      return "GITHUB_RESOURCE_LIMIT";
    case "AUTH":
      return "GITHUB_AUTH";
    case "NOT_FOUND":
      return "GITHUB_NOT_FOUND";
    case "NETWORK":
      return "GITHUB_NETWORK";
    case "UNKNOWN":
    default:
      return "GITHUB_UNKNOWN";
  }
}

function extractPgCode(error: unknown): string | undefined {
  if (!isRecord(error)) return undefined;
  if (typeof error.code === "string" && error.code.trim()) {
    return error.code.trim();
  }
  if (isRecord(error.cause) && typeof error.cause.code === "string" && error.cause.code.trim()) {
    return error.cause.code.trim();
  }
  return undefined;
}

function extractErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message || error.name || "Unknown error";
  }
  if (typeof error === "string" && error.trim()) {
    return error.trim();
  }
  if (isRecord(error) && typeof error.message === "string" && error.message.trim()) {
    return error.message.trim();
  }
  return String(error);
}

function extractErrorStack(primaryError: unknown, fallbackError: unknown): string | undefined {
  if (primaryError instanceof Error && primaryError.stack) {
    return primaryError.stack;
  }
  if (fallbackError instanceof Error && fallbackError.stack) {
    return fallbackError.stack;
  }
  return undefined;
}

function isDatabaseStage(stage: ErrorStage, source: ClassifyErrorContext["source"]): boolean {
  return (
    source === "db" ||
    stage === "db_read" ||
    stage === "db_write" ||
    stage === "db_query" ||
    stage === "db_pool"
  );
}

function isPgSqlState(code: string): boolean {
  return /^[0-9A-Z]{5}$/.test(code);
}

function isNetworkFailureMessage(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("fetch failed") ||
    lower.includes("econnreset") ||
    lower.includes("etimedout") ||
    lower.includes("econnrefused") ||
    lower.includes("enotfound") ||
    lower.includes("network") ||
    lower.includes("socket hang up") ||
    lower.includes("aborted")
  );
}

function normalizeMessageForFingerprint(message: string): string {
  return message
    .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, "<uuid>")
    .replace(/\b\d+\b/g, "<n>")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

function buildFingerprint(input: {
  source: string;
  routeOrJob: string;
  code: string;
  stage: string;
  message: string;
}): string {
  const raw = [
    input.source,
    input.routeOrJob,
    input.code,
    input.stage,
    normalizeMessageForFingerprint(input.message),
  ].join("|");

  return `err_${createHash("sha256").update(raw).digest("hex").slice(0, 20)}`;
}

function resolveDefaultSeverity(
  code: CategorizedErrorCode,
  meta: ClassifyErrorContext,
): ErrorSeverity {
  if (meta.severity) {
    return meta.severity;
  }

  if (
    code === "GITHUB_NOT_FOUND" ||
    code === "PARTIAL_FETCH_ISSUES" ||
    code === "PARTIAL_FETCH_DISCUSSIONS" ||
    code === "STALE_GITHUB_FALLBACK" ||
    code === "CACHE_READ_ERROR" ||
    code === "CACHE_WRITE_ERROR" ||
    code === "VALIDATION_ERROR"
  ) {
    return "warn";
  }

  return "error";
}

export function classifyPartialFetchPart(part: string): {
  code: CategorizedErrorCode;
  stage: ErrorStage;
} {
  switch (part) {
    case "user":
      return { code: "PARTIAL_FETCH_USER", stage: "user_profile" };
    case "pullRequests":
      return { code: "PARTIAL_FETCH_PULL_REQUESTS", stage: "pull_requests" };
    case "issues":
      return { code: "PARTIAL_FETCH_ISSUES", stage: "issues" };
    case "discussions":
      return { code: "PARTIAL_FETCH_DISCUSSIONS", stage: "discussions" };
    case "github":
      return { code: "STALE_GITHUB_FALLBACK", stage: "stale_fallback" };
    default:
      return { code: "GITHUB_UNKNOWN", stage: "unknown" };
  }
}

export function classifyError(error: unknown, meta: ClassifyErrorContext): CategorizedError {
  const { innerError, wrappedUsername, attachedStage } = unwrapError(error);
  const stage: ErrorStage = attachedStage ?? meta.stage ?? "unknown";
  const message = extractErrorMessage(innerError);
  const pgCode = extractPgCode(innerError);

  const target: ErrorTarget | undefined =
    meta.target || wrappedUsername
      ? {
          ...meta.target,
          ...(wrappedUsername && !meta.target?.username ? { username: wrappedUsername } : {}),
        }
      : undefined;

  let code: CategorizedErrorCode = "UNEXPECTED_ERROR";
  let rateLimit: CategorizedRateLimit | undefined;
  let httpStatus = meta.httpStatus;
  let operationName: string | undefined;

  if (innerError instanceof GitHubApiError) {
    code = mapGitHubKindToCode(innerError.kind);
    httpStatus = httpStatus ?? innerError.status;
    operationName = innerError.operationName;
    rateLimit = {
      ...innerError.rateLimit,
      ...(innerError.retryAfterMs !== undefined
        ? { retryAfterSeconds: Math.max(1, Math.ceil(innerError.retryAfterMs / 1000)) }
        : {}),
    };
  } else if (message.toLowerCase() === "user not found") {
    code = "GITHUB_NOT_FOUND";
    httpStatus = httpStatus ?? 404;
  } else if (stage === "cache_read" || meta.source === "cache") {
    code = stage === "cache_write" ? "CACHE_WRITE_ERROR" : "CACHE_READ_ERROR";
  } else if (
    stage === "source_yaml" ||
    message.startsWith("Leaderboard source returned") ||
    message.startsWith("Invalid or empty leaderboard source data")
  ) {
    code = "LEADERBOARD_SOURCE_ERROR";
  } else if (stage === "db_pool") {
    code = "DB_POOL_ERROR";
  } else if (pgCode && DB_TIMEOUT_CODES.has(pgCode)) {
    code = "DB_QUERY_TIMEOUT";
  } else if (pgCode && DB_CONNECTION_CODES.has(pgCode)) {
    code = "DB_CONNECTION_ERROR";
  } else if (
    isDatabaseStage(stage, meta.source) ||
    (pgCode !== undefined && isPgSqlState(pgCode))
  ) {
    const lower = message.toLowerCase();
    if (lower.includes("timeout") || lower.includes("timed out")) {
      code = "DB_QUERY_TIMEOUT";
    } else if (
      lower.includes("connect") ||
      lower.includes("econn") ||
      lower.includes("terminated")
    ) {
      code = "DB_CONNECTION_ERROR";
    } else {
      code = "DB_QUERY_ERROR";
    }
  } else if (
    (stage === "user_profile" ||
      stage === "pull_requests" ||
      stage === "issues" ||
      stage === "discussions" ||
      meta.source === "github") &&
    isNetworkFailureMessage(message)
  ) {
    code = "GITHUB_NETWORK";
  } else if (message.toLowerCase().includes("rate limit")) {
    code = "RATE_LIMITED";
  }

  const severity = resolveDefaultSeverity(code, meta);
  const stack = extractErrorStack(innerError, error);

  const mergedContext =
    meta.context || operationName
      ? {
          ...meta.context,
          ...(operationName ? { operationName } : {}),
        }
      : undefined;

  return {
    fingerprint: buildFingerprint({
      source: meta.source,
      routeOrJob: meta.routeOrJob,
      code,
      stage,
      message,
    }),
    code,
    severity,
    source: meta.source,
    stage,
    routeOrJob: meta.routeOrJob,
    message,
    ...(meta.requestId ? { requestId: meta.requestId } : {}),
    ...(meta.runId ? { runId: meta.runId } : {}),
    ...(target ? { target } : {}),
    ...(rateLimit ? { rateLimit } : {}),
    ...(pgCode ? { pgCode } : {}),
    ...(httpStatus !== undefined ? { httpStatus } : {}),
    ...(stack ? { stack } : {}),
    ...(mergedContext ? { context: mergedContext } : {}),
    occurredAt: new Date().toISOString(),
  };
}

export function summarizeCategorizedErrors(
  items: ReadonlyArray<{ code: CategorizedErrorCode | string }>,
): Record<string, number> {
  const summary: Record<string, number> = {};
  for (const item of items) {
    summary[item.code] = (summary[item.code] ?? 0) + 1;
  }
  return summary;
}
