import { afterEach, describe, expect, test, vi } from "vitest";
import { UserFetchError } from "@/features/developer/services/user-service";
import { GitHubApiError } from "@/lib/github/github-graphql-client";
import { logger } from "@/lib/logger";
import {
  attachErrorStage,
  classifyError,
  clearLogSinks,
  createRequestId,
  registerLogSink,
  reportPartialFetchWarnings,
  reportServerError,
  summarizeCategorizedErrors,
} from "../index";

describe("observability error classification and reporting", () => {
  afterEach(() => {
    clearLogSinks();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  test("classifies GitHub rate limit error inside UserFetchError with stage and rateLimit", () => {
    const inner = attachErrorStage(
      new GitHubApiError({
        message: "API rate limit exceeded",
        kind: "PRIMARY_RATE_LIMIT",
        status: 403,
        rateLimit: { limit: 5000, remaining: 0, used: 5000, resetAt: 1700000000 },
        retryAfterMs: 45_000,
        operationName: "FetchUserPullRequests",
      }),
      "pull_requests",
    );
    const wrapped = new UserFetchError("torvalds", inner);

    const categorized = classifyError(wrapped, {
      source: "api",
      routeOrJob: "/api/user/[username]",
      requestId: "req_abc123",
    });

    expect(categorized.code).toBe("RATE_LIMITED");
    expect(categorized.severity).toBe("error");
    expect(categorized.stage).toBe("pull_requests");
    expect(categorized.target?.username).toBe("torvalds");
    expect(categorized.httpStatus).toBe(403);
    expect(categorized.requestId).toBe("req_abc123");
    expect(categorized.context).toEqual({ operationName: "FetchUserPullRequests" });
    expect(categorized.rateLimit).toEqual({
      limit: 5000,
      remaining: 0,
      used: 5000,
      resetAt: 1700000000,
      retryAfterSeconds: 45,
    });
    expect(categorized.fingerprint).toMatch(/^err_[0-9a-f]{20}$/);
  });

  test("classifies user-not-found errors as warnings with GITHUB_NOT_FOUND", () => {
    const err = attachErrorStage(new Error("User not found"), "user_profile");
    const categorized = classifyError(new UserFetchError("missing-dev", err), {
      source: "api",
      routeOrJob: "/api/user/[username]",
    });

    expect(categorized.code).toBe("GITHUB_NOT_FOUND");
    expect(categorized.severity).toBe("warn");
    expect(categorized.stage).toBe("user_profile");
    expect(categorized.target?.username).toBe("missing-dev");
  });

  test("classifies PostgreSQL connection, timeout, and query errors", () => {
    const connErr = Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:5432"), {
      code: "ECONNREFUSED",
    });
    const timeoutErr = Object.assign(new Error("canceling statement due to statement timeout"), {
      code: "57014",
    });
    const sqlErr = Object.assign(new Error("duplicate key value violates unique constraint"), {
      code: "23505",
    });

    const categorizedConn = classifyError(connErr, {
      source: "db",
      stage: "db_query",
      routeOrJob: "getLeaderboardResult",
      target: { country: "germany" },
    });
    const categorizedTimeout = classifyError(timeoutErr, {
      source: "db",
      stage: "db_read",
      routeOrJob: "getUserProfile",
    });
    const categorizedSql = classifyError(sqlErr, {
      source: "db",
      stage: "db_write",
      routeOrJob: "persistUserScores",
    });

    expect(categorizedConn.code).toBe("DB_CONNECTION_ERROR");
    expect(categorizedConn.pgCode).toBe("ECONNREFUSED");
    expect(categorizedTimeout.code).toBe("DB_QUERY_TIMEOUT");
    expect(categorizedTimeout.pgCode).toBe("57014");
    expect(categorizedSql.code).toBe("DB_QUERY_ERROR");
    expect(categorizedSql.pgCode).toBe("23505");
  });

  test("classifies leaderboard source YAML errors", () => {
    const err = attachErrorStage(
      new Error('Leaderboard source returned 503 for "japan"'),
      "source_yaml",
    );
    const categorized = classifyError(err, {
      source: "cron",
      routeOrJob: "cron:japan",
    });

    expect(categorized.code).toBe("LEADERBOARD_SOURCE_ERROR");
    expect(categorized.stage).toBe("source_yaml");
  });

  test("produces stable fingerprints across dynamic numbers", () => {
    const a = classifyError(new Error("Timeout after 1200 ms"), {
      source: "cron",
      stage: "user_profile",
      routeOrJob: "seedNewUsers",
    });
    const b = classifyError(new Error("Timeout after 4500 ms"), {
      source: "cron",
      stage: "user_profile",
      routeOrJob: "seedNewUsers",
    });

    expect(a.fingerprint).toBe(b.fingerprint);
  });

  test("reports categorized errors to logger and isolates failing log sinks", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const writtenCodes: string[] = [];

    registerLogSink({
      name: "failing-sink",
      writeError: () => {
        throw new Error("sink exploded");
      },
    });
    registerLogSink({
      name: "healthy-sink",
      writeError: (event) => {
        writtenCodes.push(event.code);
      },
    });

    const result = reportServerError(
      new GitHubApiError({
        message: "Bad credentials",
        kind: "AUTH",
        status: 401,
        rateLimit: {},
      }),
      {
        source: "api",
        routeOrJob: "/api/compare",
        requestId: "req_test1",
        target: { usernames: ["a", "b"] },
      },
    );

    expect(result.code).toBe("GITHUB_AUTH");
    expect(errorSpy).toHaveBeenCalledTimes(1);

    await vi.waitFor(() => {
      expect(writtenCodes).toEqual(["GITHUB_AUTH"]);
    });
    expect(warnSpy).toHaveBeenCalled();
  });

  test("reports partial fetch warnings with specific codes and summarizes counts", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const warnings = reportPartialFetchWarnings(
      [
        { part: "issues", reason: "Issues search timed out" },
        { part: "discussions", reason: "Discussions rate limit" },
        { part: "github", reason: "Served stale DB fallback" },
      ],
      {
        source: "github",
        routeOrJob: "getUserProfile",
        target: { username: "octocat" },
      },
    );

    expect(warnings.map((w) => w.code)).toEqual([
      "PARTIAL_FETCH_ISSUES",
      "PARTIAL_FETCH_DISCUSSIONS",
      "STALE_GITHUB_FALLBACK",
    ]);
    expect(warnSpy).toHaveBeenCalledTimes(3);
    expect(summarizeCategorizedErrors(warnings)).toEqual({
      PARTIAL_FETCH_ISSUES: 1,
      PARTIAL_FETCH_DISCUSSIONS: 1,
      STALE_GITHUB_FALLBACK: 1,
    });
  });

  test("logger emits single-line JSON without ANSI codes in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("LOG_SERVICE", "leaderboard-cron");
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    logger.error("Cron fatal", { err: new Error("boom") });

    expect(errorSpy).toHaveBeenCalledTimes(1);
    const rawLine = errorSpy.mock.calls[0]?.[0] as string;
    expect(rawLine).not.toContain("\x1b[");
    const parsed = JSON.parse(rawLine) as {
      level: string;
      service: string;
      message: string;
      data: { err: { name: string; message: string } };
    };
    expect(parsed.level).toBe("ERROR");
    expect(parsed.service).toBe("leaderboard-cron");
    expect(parsed.message).toBe("Cron fatal");
    expect(parsed.data.err.message).toBe("boom");
  });

  test("createRequestId reuses incoming header or generates req_ prefix", () => {
    const withHeader = new Request("http://localhost/api/test", {
      headers: { "x-request-id": "req_custom_99" },
    });
    const withoutHeader = new Request("http://localhost/api/test");

    expect(createRequestId(withHeader)).toBe("req_custom_99");
    expect(createRequestId(withoutHeader)).toMatch(/^req_[0-9a-f]{12}$/);
  });
});
