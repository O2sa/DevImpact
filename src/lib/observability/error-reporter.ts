import { randomUUID } from "node:crypto";
import { scheduleBackground } from "@/lib/background";
import { logger } from "@/lib/logger";
import { classifyError, classifyPartialFetchPart } from "./error-classifier";
import type { CategorizedError, ClassifyErrorContext, LogSink } from "./types";

const sinks = new Set<LogSink>();

export function registerLogSink(sink: LogSink): () => void {
  sinks.add(sink);
  return () => {
    sinks.delete(sink);
  };
}

export function clearLogSinks(): void {
  sinks.clear();
}

export function createRequestId(request?: Request): string {
  const fromHeader =
    request?.headers.get("x-request-id")?.trim() || request?.headers.get("x-vercel-id")?.trim();
  if (fromHeader) {
    return fromHeader.slice(0, 64);
  }
  return `req_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
}

export function createRunId(prefix = "cron"): string {
  return `${prefix}_${Date.now().toString(36)}_${randomUUID().replace(/-/g, "").slice(0, 8)}`;
}

function dispatchToSinks(event: CategorizedError): void {
  if (sinks.size === 0) return;

  const activeSinks = Array.from(sinks);
  scheduleBackground(async () => {
    await Promise.allSettled(
      activeSinks.map(async (sink) => {
        try {
          await sink.writeError(event);
        } catch (sinkErr) {
          logger.warn("Observability log sink failed", {
            sink: sink.name,
            error: sinkErr instanceof Error ? sinkErr.message : String(sinkErr),
          });
        }
      }),
    );
  });
}

function logCategorizedError(event: CategorizedError): void {
  const payload: Record<string, unknown> = {
    fingerprint: event.fingerprint,
    code: event.code,
    source: event.source,
    stage: event.stage,
    routeOrJob: event.routeOrJob,
    ...(event.requestId ? { requestId: event.requestId } : {}),
    ...(event.runId ? { runId: event.runId } : {}),
    ...(event.target ? { target: event.target } : {}),
    ...(event.rateLimit ? { rateLimit: event.rateLimit } : {}),
    ...(event.pgCode ? { pgCode: event.pgCode } : {}),
    ...(event.httpStatus !== undefined ? { httpStatus: event.httpStatus } : {}),
    ...(event.context ? { context: event.context } : {}),
    ...(event.stack ? { stack: event.stack } : {}),
  };

  if (event.severity === "warn") {
    logger.warn(`[${event.code}] ${event.message}`, payload);
  } else {
    logger.error(`[${event.code}] ${event.message}`, payload);
  }
}

/**
 * Classifies an exception into a structured, fingerprinted error record,
 * logs it immediately, and schedules non-blocking delivery to registered sinks.
 */
export function reportServerError(error: unknown, meta: ClassifyErrorContext): CategorizedError {
  const categorized = classifyError(error, meta);
  logCategorizedError(categorized);
  dispatchToSinks(categorized);
  return categorized;
}

/**
 * Reports non-fatal partial GitHub fetch failures (e.g. issues/discussions
 * or stale DB fallback) as categorized warnings so silent degradations become visible.
 */
export function reportPartialFetchWarnings(
  warnings: ReadonlyArray<{ part: string; reason: string }>,
  meta: Omit<ClassifyErrorContext, "stage" | "severity">,
): CategorizedError[] {
  if (warnings.length === 0) return [];

  return warnings.map((warning) => {
    const { code, stage } = classifyPartialFetchPart(warning.part);
    const categorized = classifyError(new Error(warning.reason), {
      ...meta,
      stage,
      severity: "warn",
      context: {
        ...meta.context,
        partialPart: warning.part,
      },
    });
    const normalized: CategorizedError = {
      ...categorized,
      code,
      stage,
    };

    logCategorizedError(normalized);
    dispatchToSinks(normalized);
    return normalized;
  });
}
