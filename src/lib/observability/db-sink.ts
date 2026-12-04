import type { DatabaseStore, UpsertSystemLogParams } from "@/lib/db";
import { logger } from "@/lib/logger";
import type { CategorizedError, LogSink } from "./types";

const DEFAULT_DB_SINK_TIMEOUT_MS = 2_500;
const MAX_STACK_LENGTH = 4_000;

let warnedMissingTable = false;

export function toSystemLogParams(event: CategorizedError): UpsertSystemLogParams {
  return {
    fingerprint: event.fingerprint,
    kind: event.severity === "warn" ? "warn" : "error",
    source: event.source,
    level: event.severity,
    status: "open",
    routeOrJob: event.routeOrJob,
    errorCode: event.code,
    stage: event.stage,
    message: event.message,
    requestId: event.requestId ?? null,
    runId: event.runId ?? null,
    details: {
      ...(event.target ? { target: event.target } : {}),
      ...(event.rateLimit ? { rateLimit: event.rateLimit } : {}),
      ...(event.pgCode ? { pgCode: event.pgCode } : {}),
      ...(event.httpStatus !== undefined ? { httpStatus: event.httpStatus } : {}),
      ...(event.context ? { context: event.context } : {}),
      ...(event.stack ? { stack: event.stack.slice(0, MAX_STACK_LENGTH) } : {}),
      occurredAt: event.occurredAt,
    },
  };
}

function isUndefinedTableError(error: unknown): boolean {
  return (
    error !== null &&
    typeof error === "object" &&
    "code" in error &&
    (error as { code?: unknown }).code === "42P01"
  );
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Database log sink timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

export function createDatabaseLogSink(
  db: Pick<DatabaseStore, "upsertSystemLog">,
  options?: { timeoutMs?: number },
): LogSink {
  const timeoutMs = options?.timeoutMs ?? DEFAULT_DB_SINK_TIMEOUT_MS;

  return {
    name: "postgres-system-logs",
    async writeError(event: CategorizedError): Promise<void> {
      try {
        await withTimeout(db.upsertSystemLog(toSystemLogParams(event)), timeoutMs);
      } catch (err: unknown) {
        if (isUndefinedTableError(err)) {
          if (!warnedMissingTable) {
            warnedMissingTable = true;
            logger.warn(
              "system_logs table does not exist yet; run database migrations (pnpm db:migrate) to enable persistent error logging",
            );
          }
          return;
        }
        throw err;
      }
    },
  };
}
