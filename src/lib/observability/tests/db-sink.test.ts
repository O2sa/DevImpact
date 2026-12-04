import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  clearLogSinks,
  createDatabaseLogSink,
  flushLogSinks,
  registerLogSink,
  reportServerError,
  toSystemLogParams,
} from "../index";

describe("database log sink", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    clearLogSinks();
    vi.restoreAllMocks();
  });

  test("createDatabaseLogSink persists mapped system_logs parameters", async () => {
    const upsertSystemLog = vi.fn().mockResolvedValue(undefined);
    const sink = createDatabaseLogSink({ upsertSystemLog });

    registerLogSink(sink);
    reportServerError(new Error("connect ECONNREFUSED 127.0.0.1:5432"), {
      source: "db",
      stage: "db_query",
      routeOrJob: "getLeaderboardResult",
      requestId: "req_db1",
      target: { country: "japan" },
    });

    await flushLogSinks();

    expect(upsertSystemLog).toHaveBeenCalledTimes(1);
    const payload = upsertSystemLog.mock.calls[0]?.[0] as ReturnType<typeof toSystemLogParams>;
    expect(payload.kind).toBe("error");
    expect(payload.source).toBe("db");
    expect(payload.routeOrJob).toBe("getLeaderboardResult");
    expect(payload.requestId).toBe("req_db1");
    expect(payload.details).toMatchObject({
      target: { country: "japan" },
    });
  });

  test("createDatabaseLogSink handles missing system_logs table (42P01) without throwing", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const upsertSystemLog = vi
      .fn()
      .mockRejectedValue(
        Object.assign(new Error('relation "system_logs" does not exist'), { code: "42P01" }),
      );
    const sink = createDatabaseLogSink({ upsertSystemLog });

    await expect(
      sink.writeError({
        fingerprint: "err_missing_table",
        code: "UNEXPECTED_ERROR",
        severity: "error",
        source: "api",
        stage: "unknown",
        routeOrJob: "/api/test",
        message: "boom",
        occurredAt: new Date().toISOString(),
      }),
    ).resolves.toBeUndefined();

    expect(warnSpy).toHaveBeenCalledTimes(1);
  });
});
