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
