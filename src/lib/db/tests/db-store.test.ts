import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const mockQuery = vi.fn();

vi.mock("pg", () => {
  class MockPool {
    query = mockQuery;
    on = vi.fn();
  }
  return {
    Pool: MockPool,
  };
});

// Set dummy DATABASE_URL so getPoolConfig does not throw
process.env.DATABASE_URL = "postgresql://dummy:dummy@localhost:5432/dummydb";

import { DatabaseStore } from "../db-store";

describe("DatabaseStore.getExistingUsernames", () => {
  let store: DatabaseStore;

  beforeEach(() => {
    vi.clearAllMocks();
    store = new DatabaseStore();
  });

  test("returns empty Set immediately when input array is empty without querying database", async () => {
    const result = await store.getExistingUsernames([]);
    expect(result.size).toBe(0);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  test("returns empty Set when input contains only empty or whitespace strings", async () => {
    const result = await store.getExistingUsernames(["", "   "]);
    expect(result.size).toBe(0);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  test("normalizes, deduplicates, and queries database with ANY($1::text[])", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [{ username: "alice" }, { username: "bob" }],
      rowCount: 2,
    });

    const result = await store.getExistingUsernames([" Alice ", "ALICE", "bob", "Charlie"]);

    expect(mockQuery).toHaveBeenCalledTimes(1);
    const [query, params] = mockQuery.mock.calls[0];
    expect(query).toContain(
      "SELECT LOWER(username) AS username FROM github_users WHERE LOWER(username) = ANY($1::text[])",
    );
    expect(params).toEqual([["alice", "bob", "charlie"]]);

    expect(result).toBeInstanceOf(Set);
    expect(result.has("alice")).toBe(true);
    expect(result.has("bob")).toBe(true);
    expect(result.has("charlie")).toBe(false);
  });
});

describe("DatabaseStore.getNextCountryToCalculate", () => {
  let store: DatabaseStore;

  beforeEach(() => {
    vi.clearAllMocks();
    store = new DatabaseStore();
  });

  test("returns null when no rows match", async () => {
    // 1st query: auto-recover timed out calculations
    mockQuery.mockResolvedValueOnce({ rows: [], rowCount: 0 });
    // 2nd query: atomic CTE claim
    mockQuery.mockResolvedValueOnce({ rows: [], rowCount: 0 });

    const result = await store.getNextCountryToCalculate();
    expect(result).toBeNull();
    expect(mockQuery).toHaveBeenCalledTimes(2);
    expect(mockQuery.mock.calls[1][0]).toContain("FOR UPDATE SKIP LOCKED");
  });

  test("atomically claims next country and returns slug and title", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [], rowCount: 0 });
    mockQuery.mockResolvedValueOnce({
      rows: [{ country_slug: "egypt", country_title: "Egypt" }],
      rowCount: 1,
    });

    const result = await store.getNextCountryToCalculate();
    expect(result).toEqual({ slug: "egypt", title: "Egypt" });
    expect(mockQuery).toHaveBeenCalledTimes(2);
    const claimQuery = mockQuery.mock.calls[1][0];
    expect(claimQuery).toContain("FOR UPDATE SKIP LOCKED");
    expect(claimQuery).toContain("SET status = 'running'");
  });
});

describe("DatabaseStore stale user queries", () => {
  let store: DatabaseStore;

  beforeEach(() => {
    vi.clearAllMocks();
    store = new DatabaseStore();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("getUserProfile selects updated_at for runtime staleness checks", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [], rowCount: 0 });

    await store.getUserProfile("torvalds");

    expect(mockQuery).toHaveBeenCalledTimes(1);
    const [query, params] = mockQuery.mock.calls[0];
    expect(query).toContain("updated_at");
    expect(params).toEqual(["torvalds"]);
  });

  test("getTopStaleUsers filters by updated_at and GITHUB_USER_STALE_DAYS", async () => {
    vi.stubEnv("GITHUB_USER_STALE_DAYS", "7");
    mockQuery.mockResolvedValueOnce({ rows: [], rowCount: 0 });

    await store.getTopStaleUsers("sweden", 50);

    expect(mockQuery).toHaveBeenCalledTimes(1);
    const [query, params] = mockQuery.mock.calls[0];
    expect(query).toContain("updated_at < NOW() - ($2 || ' days')::INTERVAL");
    expect(params).toEqual(["sweden", 7, 50]);
  });
});

describe("DatabaseStore system_logs persistence", () => {
  let store: DatabaseStore;

  beforeEach(() => {
    vi.clearAllMocks();
    store = new DatabaseStore();
  });

  test("upsertSystemLog inserts with ON CONFLICT (fingerprint) and truncates long messages", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [], rowCount: 1 });
    const longMsg = "x".repeat(1500);

    await store.upsertSystemLog({
      fingerprint: "err_abc123",
      kind: "error",
      source: "api",
      level: "error",
      status: "open",
      routeOrJob: "/api/user/[username]",
      errorCode: "RATE_LIMITED",
      stage: "pull_requests",
      message: longMsg,
      requestId: "req_123",
      details: { username: "torvalds" },
    });

    expect(mockQuery).toHaveBeenCalledTimes(1);
    const [query, params] = mockQuery.mock.calls[0];
    expect(query).toContain("INSERT INTO system_logs");
    expect(query).toContain("ON CONFLICT (fingerprint) DO UPDATE SET");
    expect((params[8] as string).length).toBe(1000);
    expect(params[12]).toBe(JSON.stringify({ username: "torvalds" }));
  });

  test("querySystemLogs applies filters and bounds limit/hours", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ id: 1, fingerprint: "err_1" }], rowCount: 1 });

    const rows = await store.querySystemLogs({
      hours: 48,
      limit: 25,
      kind: "error",
      source: "api",
      errorCode: "RATE_LIMITED",
    });

    expect(rows).toHaveLength(1);
    const [query, params] = mockQuery.mock.calls[0];
    expect(query).toContain("kind = $2");
    expect(query).toContain("source = $3");
    expect(query).toContain("error_code = $4");
    expect(params).toEqual([48, "error", "api", "RATE_LIMITED", 25]);
  });

  test("getObservabilitySummary aggregates open groups and occurrences", async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [
          {
            error_code: "RATE_LIMITED",
            source: "api",
            level: "error",
            group_count: "2",
            occurrence_sum: "15",
          },
          {
            error_code: "GITHUB_NOT_FOUND",
            source: "cron",
            level: "warn",
            group_count: "1",
            occurrence_sum: "4",
          },
        ],
        rowCount: 2,
      })
      .mockResolvedValueOnce({
        rows: [{ id: 10, kind: "cron_run", status: "completed" }],
        rowCount: 1,
      });

    const summary = await store.getObservabilitySummary(24);

    expect(summary.totalGroups).toBe(3);
    expect(summary.totalOccurrences).toBe(19);
    expect(summary.byCode.RATE_LIMITED).toEqual({ groups: 2, occurrences: 15 });
    expect(summary.bySource.cron).toEqual({ groups: 1, occurrences: 4 });
    expect(summary.lastCronRun?.id).toBe(10);
  });

  test("pruneSystemLogs deletes expired error and cron rows separately", async () => {
    mockQuery
      .mockResolvedValueOnce({ rows: [], rowCount: 7 })
      .mockResolvedValueOnce({ rows: [], rowCount: 2 });

    const result = await store.pruneSystemLogs({ errorRetentionDays: 30, cronRetentionDays: 90 });

    expect(result).toEqual({ deletedErrors: 7, deletedCronRuns: 2 });
    expect(mockQuery).toHaveBeenCalledTimes(2);
    expect(mockQuery.mock.calls[0][1]).toEqual([30]);
    expect(mockQuery.mock.calls[1][1]).toEqual([90]);
  });
});

describe("DatabaseStore home observatory aggregations", () => {
  let store: DatabaseStore;

  beforeEach(() => {
    vi.clearAllMocks();
    store = new DatabaseStore();
  });

  test("getPlatformPulseStats aggregates single-scan counts and averages", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          total_developers: "1500",
          active_countries: "42",
          avg_repo_score: "120.5",
          avg_pr_score: "240.25",
          avg_contribution_score: "60",
          avg_final_score: "168.3",
          max_final_score: "980",
        },
      ],
      rowCount: 1,
    });

    const stats = await store.getPlatformPulseStats();

    expect(mockQuery).toHaveBeenCalledTimes(1);
    const [query] = mockQuery.mock.calls[0];
    expect(query).toContain("FROM github_users");
    expect(query).not.toContain("leaderboard_calculation");
    expect(stats).toEqual({
      total_developers: 1500,
      active_countries: 42,
      avg_repo_score: 120.5,
      avg_pr_score: 240.25,
      avg_contribution_score: 60,
      avg_final_score: 168.3,
      max_final_score: 980,
    });
  });

  test("getTopGlobalDevelopers clamps limit and returns numeric scores", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          username: "torvalds",
          name: "Linus Torvalds",
          avatar_url: "https://example.com/torvalds.png",
          country: "united_states",
          repo_score: 500,
          pr_score: 20,
          contribution_score: 10,
          final_score: 235,
        },
      ],
      rowCount: 1,
    });

    const rows = await store.getTopGlobalDevelopers(500);

    expect(mockQuery).toHaveBeenCalledTimes(1);
    const [query, params] = mockQuery.mock.calls[0];
    expect(query).toContain("ORDER BY final_score DESC, username ASC");
    expect(params).toEqual([100]);
    expect(rows).toHaveLength(1);
    expect(rows[0].final_score).toBe(235);
  });

  test("getTopCountriesStats uses CTE with DISTINCT ON (country), defaults limit to 24, and includes total_score and leader", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          country: "egypt",
          developer_count: "85",
          total_score: "10880",
          avg_repo_score: "95.5",
          avg_pr_score: "180",
          avg_contribution_score: "40",
          avg_final_score: "128",
          max_final_score: "640",
          leader_username: "leader_eg",
          leader_name: "Egypt Leader",
          leader_avatar_url: "https://example.com/leader_eg.png",
          leader_repo_score: "100",
          leader_pr_score: "300",
          leader_contribution_score: "100",
          leader_final_score: "190",
        },
      ],
      rowCount: 1,
    });

    const rows = await store.getTopCountriesStats();

    expect(mockQuery).toHaveBeenCalledTimes(1);
    const [query, params] = mockQuery.mock.calls[0];
    expect(query).toContain("WHERE country IS NOT NULL AND country <> ''");
    expect(query).toContain("DISTINCT ON (country)");
    expect(query).toContain("ORDER BY country, final_score DESC, updated_at DESC");
    expect(query).toContain(
      "ORDER BY ca.total_score DESC, ca.developer_count DESC, ca.country ASC",
    );
    expect(params).toEqual([24]);
    expect(rows).toEqual([
      {
        country: "egypt",
        developer_count: 85,
        total_score: 10880,
        avg_repo_score: 95.5,
        avg_pr_score: 180,
        avg_contribution_score: 40,
        avg_final_score: 128,
        max_final_score: 640,
        leader_username: "leader_eg",
        leader_name: "Egypt Leader",
        leader_avatar_url: "https://example.com/leader_eg.png",
        leader_repo_score: 100,
        leader_pr_score: 300,
        leader_contribution_score: 100,
        leader_final_score: 190,
      },
    ]);
  });
});
