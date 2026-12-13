import { Pool, PoolConfig } from "pg";
import countries from "@/data/countries.json";
import { reportServerError } from "@/lib/observability";
import { getGitHubUserStaleDays } from "@/utils/stale";
import type { GitHubUserData } from "@/lib/github";
import type { CalculateUserScoreResult } from "@/features/scoring";

// ─── Types ─────────────────────────────────────────────────────────────

export type GitHubUserRow<TRaw = GitHubUserData, TScores = CalculateUserScoreResult> = {
  username: string;
  name: string | null;
  avatar_url: string;
  location: string | null;
  country: string | null;
  raw_data: TRaw;
  scores: TScores;
  repo_score: number;
  pr_score: number;
  contribution_score: number;
  final_score: number;
  fetched_at: Date;
  stale_after: Date;
  created_at: Date;
  updated_at: Date;
};

export type LeaderboardUserRow = Pick<
  GitHubUserRow,
  | "username"
  | "name"
  | "avatar_url"
  | "repo_score"
  | "pr_score"
  | "contribution_score"
  | "final_score"
>;

export type UserProfileRow = Pick<
  GitHubUserRow,
  | "username"
  | "name"
  | "avatar_url"
  | "location"
  | "country"
  | "scores"
  | "repo_score"
  | "pr_score"
  | "contribution_score"
  | "final_score"
  | "stale_after"
  | "updated_at"
>;

export type TopStaleUserRow = Pick<
  GitHubUserRow,
  "username" | "stale_after" | "updated_at" | "final_score"
>;

export type GlobalTopDeveloperRow = Pick<
  GitHubUserRow,
  | "username"
  | "name"
  | "avatar_url"
  | "country"
  | "repo_score"
  | "pr_score"
  | "contribution_score"
  | "final_score"
>;

export type PlatformPulseRow = {
  total_developers: number;
  active_countries: number;
  avg_repo_score: number;
  avg_pr_score: number;
  avg_contribution_score: number;
  avg_final_score: number;
  max_final_score: number;
};

export type TopCountryStatRow = {
  country: string;
  developer_count: number;
  total_score: number;
  avg_repo_score: number;
  avg_pr_score: number;
  avg_contribution_score: number;
  avg_final_score: number;
  max_final_score: number;
  leader_username: string;
  leader_name: string | null;
  leader_avatar_url: string;
  leader_repo_score: number;
  leader_pr_score: number;
  leader_contribution_score: number;
  leader_final_score: number;
};

export type SystemLogKind = "error" | "warn" | "cron_run";
export type SystemLogLevel = "info" | "warn" | "error";
export type SystemLogStatus =
  | "open"
  | "resolved"
  | "running"
  | "completed"
  | "completed_with_errors"
  | "failed"
  | "interrupted";

export type UpsertSystemLogParams = {
  fingerprint: string;
  kind: SystemLogKind;
  source: string;
  level: SystemLogLevel;
  status: SystemLogStatus;
  routeOrJob: string;
  errorCode?: string | null;
  stage?: string | null;
  message: string;
  requestId?: string | null;
  runId?: string | null;
  durationMs?: number | null;
  details?: Record<string, unknown>;
};

export type SystemLogRow = {
  id: number;
  fingerprint: string;
  kind: SystemLogKind;
  source: string;
  level: SystemLogLevel;
  status: SystemLogStatus;
  route_or_job: string;
  error_code: string | null;
  stage: string | null;
  message: string;
  request_id: string | null;
  run_id: string | null;
  occurrence_count: number;
  duration_ms: number | null;
  details: Record<string, unknown>;
  first_seen_at: Date;
  last_seen_at: Date;
};

export type SystemLogQueryFilters = {
  hours?: number;
  limit?: number;
  kind?: SystemLogKind;
  source?: string;
  errorCode?: string;
  level?: SystemLogLevel;
  status?: SystemLogStatus;
};

export type ObservabilitySummary = {
  windowHours: number;
  totalGroups: number;
  totalOccurrences: number;
  byCode: Record<string, { groups: number; occurrences: number }>;
  bySource: Record<string, { groups: number; occurrences: number }>;
  byLevel: Record<string, { groups: number; occurrences: number }>;
  lastCronRun: SystemLogRow | null;
};

export type UpsertUserParams<TRaw = GitHubUserData, TScores = CalculateUserScoreResult> = {
  username: string;
  name: string | null;
  avatarUrl: string;
  location: string | null;
  country: string | null;
  rawData: TRaw;
  scores: TScores;
  repoScore: number;
  prScore: number;
  contributionScore: number;
  finalScore: number;
  staleDays: number;
};

// ─── Connection pool (singleton) ───────────────────────────────────────

type DbGlobalState = typeof globalThis & {
  __devimpactDbPool?: Pool;
};

function getPoolConfig(): PoolConfig {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error(
      "Missing DATABASE_URL environment variable. " +
        "Set it to a PostgreSQL connection string, e.g. " +
        "postgresql://user:password@localhost:5432/devimpact",
    );
  }

  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

  return {
    connectionString,
    max: isServerless ? 2 : 10,
    idleTimeoutMillis: isServerless ? 10_000 : 30_000,
    connectionTimeoutMillis: isServerless ? 20_000 : 10_000,
  };
}

let pool: Pool | null = null;

function getPool(): Pool {
  if (pool) return pool;

  const globalState = globalThis as DbGlobalState;
  if (!globalState.__devimpactDbPool) {
    globalState.__devimpactDbPool = new Pool(getPoolConfig());

    globalState.__devimpactDbPool.on("error", (err) => {
      reportServerError(err, {
        source: "db",
        stage: "db_pool",
        routeOrJob: "pg-pool",
      });
    });
  }

  pool = globalState.__devimpactDbPool;
  return pool;
}

function clampLimit(limit: number, fallback = 10, max = 100): number {
  if (!Number.isFinite(limit)) return fallback;
  return Math.max(1, Math.min(max, Math.floor(limit)));
}

// ─── DatabaseStore class ───────────────────────────────────────────────

export class DatabaseStore {
  // ── Schema ──────────────────────────────────────────────────────────

  async initializeSchema(): Promise<void> {
    const client = getPool();
    await client.query(`
      CREATE TABLE IF NOT EXISTS github_users (
        username           VARCHAR(255) PRIMARY KEY,
        name               TEXT,
        avatar_url         TEXT,
        location           TEXT,
        country            VARCHAR(100),
        raw_data           JSONB,
        scores             JSONB,
        repo_score         INTEGER DEFAULT 0,
        pr_score           INTEGER DEFAULT 0,
        contribution_score INTEGER DEFAULT 0,
        final_score        INTEGER DEFAULT 0,
        fetched_at         TIMESTAMPTZ DEFAULT NOW(),
        stale_after        TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '14 days'),
        created_at         TIMESTAMPTZ DEFAULT NOW(),
        updated_at         TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_github_users_country
        ON github_users(country);

      CREATE INDEX IF NOT EXISTS idx_github_users_country_score
        ON github_users(country, final_score DESC);

      CREATE INDEX IF NOT EXISTS idx_github_users_final_score
        ON github_users(final_score DESC);

      CREATE INDEX IF NOT EXISTS idx_github_users_stale
        ON github_users(stale_after)
        WHERE country IS NOT NULL;

      CREATE UNIQUE INDEX IF NOT EXISTS idx_github_users_username_lower
        ON github_users(LOWER(username));

      CREATE TABLE IF NOT EXISTS leaderboard_calculation (
        country_slug       VARCHAR(100) PRIMARY KEY,
        country_title      TEXT NOT NULL DEFAULT '',
        last_calculated_at TIMESTAMPTZ,
        status             VARCHAR(20) DEFAULT 'pending',
        error_message      TEXT,
        updated_at         TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_leaderboard_calc_status
        ON leaderboard_calculation(status, last_calculated_at ASC NULLS FIRST);

      CREATE TABLE IF NOT EXISTS system_logs (
        id               BIGSERIAL PRIMARY KEY,
        fingerprint      TEXT NOT NULL UNIQUE,
        kind             VARCHAR(20) NOT NULL,
        source           VARCHAR(20) NOT NULL,
        level            VARCHAR(10) NOT NULL,
        status           VARCHAR(30) NOT NULL,
        route_or_job     TEXT NOT NULL,
        error_code       VARCHAR(64),
        stage            VARCHAR(40),
        message          TEXT NOT NULL,
        request_id       VARCHAR(64),
        run_id           VARCHAR(64),
        occurrence_count INTEGER NOT NULL DEFAULT 1,
        duration_ms      INTEGER,
        details          JSONB NOT NULL DEFAULT '{}'::jsonb,
        first_seen_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        last_seen_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_system_logs_last_seen
        ON system_logs(last_seen_at DESC);

      CREATE INDEX IF NOT EXISTS idx_system_logs_kind_status
        ON system_logs(kind, status, last_seen_at DESC);

      CREATE INDEX IF NOT EXISTS idx_system_logs_error_code
        ON system_logs(error_code, last_seen_at DESC)
        WHERE error_code IS NOT NULL;
    `);
  }

  // ── Calculation tracking ──────────────────────────────────────────────

  async seedCalculationCountries(): Promise<void> {
    const client = getPool();
    const entries = countries as Array<{ slug: string; title: string; keywords: string[] }>;
    const values = entries
      .filter((c) => c.slug !== "worldwide")
      .map((c) => `('${c.slug.replace(/'/g, "''")}', '${c.title.replace(/'/g, "''")}', 'pending')`)
      .join(",\n");

    await client.query(`
      INSERT INTO leaderboard_calculation (country_slug, country_title, status)
      VALUES ${values}
      ON CONFLICT (country_slug) DO NOTHING;
    `);
  }

  async getNextCountryToCalculate(): Promise<{ slug: string; title: string } | null> {
    const client = getPool();
    // Auto-recover calculations that were interrupted (e.g. by container deploy/restart)
    await client.query(
      `UPDATE leaderboard_calculation
       SET status = 'failed', error_message = 'Interrupted by process restart or timeout', updated_at = NOW()
       WHERE status = 'running' AND updated_at < NOW() - INTERVAL '6 hours'`,
    );

    const result = await client.query(
      `WITH next_country AS (
         SELECT country_slug
         FROM leaderboard_calculation
         WHERE status != 'running'
         ORDER BY last_calculated_at ASC NULLS FIRST
         LIMIT 1
         FOR UPDATE SKIP LOCKED
       )
       UPDATE leaderboard_calculation lc
       SET status = 'running', updated_at = NOW()
       FROM next_country
       WHERE lc.country_slug = next_country.country_slug
       RETURNING lc.country_slug, lc.country_title`,
    );
    if (result.rows.length === 0) return null;
    return { slug: result.rows[0].country_slug, title: result.rows[0].country_title };
  }

  async startCalculation(countrySlug: string): Promise<void> {
    const client = getPool();
    await client.query(
      `UPDATE leaderboard_calculation SET status = 'running', updated_at = NOW() WHERE country_slug = $1`,
      [countrySlug],
    );
  }

  async finishCalculation(countrySlug: string, errorMessage?: string): Promise<void> {
    const client = getPool();
    const status = errorMessage ? "failed" : "done";
    await client.query(
      `UPDATE leaderboard_calculation SET
        status = $1,
        last_calculated_at = NOW(),
        error_message = $2,
        updated_at = NOW()
       WHERE country_slug = $3`,
      [status, errorMessage ?? null, countrySlug],
    );
  }

  // ── User operations ─────────────────────────────────────────────────

  async upsertUser(params: UpsertUserParams): Promise<void> {
    const client = getPool();
    await client.query(
      `
      INSERT INTO github_users (
        username, name, avatar_url, location, country,
        raw_data, scores,
        repo_score, pr_score, contribution_score, final_score,
        fetched_at, stale_after, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6::jsonb, $7::jsonb,
        $8, $9, $10, $11,
        NOW(), NOW() + ($12 || ' days')::INTERVAL, NOW()
      )
      ON CONFLICT (LOWER(username)) DO UPDATE SET
        username          = EXCLUDED.username,
        name              = EXCLUDED.name,
        avatar_url        = EXCLUDED.avatar_url,
        location          = EXCLUDED.location,
        country           = EXCLUDED.country,
        raw_data          = EXCLUDED.raw_data,
        scores            = EXCLUDED.scores,
        repo_score        = EXCLUDED.repo_score,
        pr_score          = EXCLUDED.pr_score,
        contribution_score = EXCLUDED.contribution_score,
        final_score       = EXCLUDED.final_score,
        fetched_at        = EXCLUDED.fetched_at,
        stale_after       = EXCLUDED.stale_after,
        updated_at        = EXCLUDED.updated_at
      `,
      [
        params.username,
        params.name,
        params.avatarUrl,
        params.location,
        params.country,
        JSON.stringify(params.rawData),
        JSON.stringify(params.scores),
        params.repoScore,
        params.prScore,
        params.contributionScore,
        params.finalScore,
        params.staleDays,
      ],
    );
  }

  async getUser(username: string): Promise<GitHubUserRow | null> {
    const client = getPool();
    const result = await client.query(
      `SELECT
        username, name, avatar_url, location, country,
        raw_data, scores, repo_score, pr_score, contribution_score, final_score,
        fetched_at, stale_after, created_at, updated_at
       FROM github_users
       WHERE LOWER(username) = LOWER($1)`,
      [username],
    );
    return result.rows[0] ?? null;
  }

  async getUserProfile(username: string): Promise<UserProfileRow | null> {
    const client = getPool();
    const result = await client.query<UserProfileRow>(
      `SELECT
        username, name, avatar_url, location, country,
        scores, repo_score, pr_score, contribution_score, final_score,
        stale_after, updated_at
       FROM github_users
       WHERE LOWER(username) = LOWER($1)`,
      [username],
    );
    return result.rows[0] ?? null;
  }

  async userExists(username: string): Promise<boolean> {
    const client = getPool();
    const result = await client.query(
      "SELECT 1 FROM github_users WHERE LOWER(username) = LOWER($1)",
      [username],
    );
    return (result.rowCount ?? 0) > 0;
  }

  async getExistingUsernames(usernames: string[]): Promise<Set<string>> {
    if (!usernames.length) {
      return new Set();
    }

    const lowerUsernames = Array.from(
      new Set(usernames.map((u) => u.trim().toLowerCase()).filter(Boolean)),
    );

    if (lowerUsernames.length === 0) {
      return new Set();
    }

    const client = getPool();
    const result = await client.query<{ username: string }>(
      "SELECT LOWER(username) AS username FROM github_users WHERE LOWER(username) = ANY($1::text[])",
      [lowerUsernames],
    );

    return new Set(result.rows.map((r) => r.username.toLowerCase()));
  }

  // ── Leaderboard operations ──────────────────────────────────────────

  async getLeaderboard(country: string, limit: number = 500): Promise<LeaderboardUserRow[]> {
    const client = getPool();
    const isWorldwide = country.trim().toLowerCase() === "worldwide";
    const result = isWorldwide
      ? await client.query(
          `SELECT username, name, avatar_url, repo_score, pr_score, contribution_score, final_score
           FROM github_users
           ORDER BY final_score DESC
           LIMIT $1`,
          [limit],
        )
      : await client.query(
          `SELECT username, name, avatar_url, repo_score, pr_score, contribution_score, final_score
           FROM github_users
           WHERE country = $1
           ORDER BY final_score DESC
           LIMIT $2`,
          [country, limit],
        );
    return result.rows;
  }

  async getLeaderboardCount(country: string): Promise<number> {
    const client = getPool();
    const isWorldwide = country.trim().toLowerCase() === "worldwide";
    const result = isWorldwide
      ? await client.query("SELECT COUNT(*) FROM github_users")
      : await client.query("SELECT COUNT(*) FROM github_users WHERE country = $1", [country]);
    return Number(result.rows[0].count);
  }

  /**
   * Returns stale users in a country, ordered by score descending.
   * These are users whose data needs to be refreshed from GitHub.
   */
  async getTopStaleUsers(country: string, limit: number = 500): Promise<TopStaleUserRow[]> {
    const client = getPool();
    const staleDays = getGitHubUserStaleDays();
    const result = await client.query(
      `SELECT username, stale_after, updated_at, final_score
       FROM github_users
       WHERE country = $1 AND updated_at < NOW() - ($2 || ' days')::INTERVAL
       ORDER BY final_score DESC
       LIMIT $3`,
      [country, staleDays, limit],
    );
    return result.rows;
  }

  /**
   * Returns the top-scoring users in a country regardless of staleness.
   * Used to determine which users to check for refresh.
   */
  async getTopUsers(country: string, limit: number = 500): Promise<TopStaleUserRow[]> {
    const client = getPool();
    const result = await client.query(
      `SELECT username, stale_after, updated_at, final_score
       FROM github_users
       WHERE country = $1
       ORDER BY final_score DESC
       LIMIT $2`,
      [country, limit],
    );
    return result.rows;
  }

  // ── Home observatory aggregations ───────────────────────────────────

  /**
   * Aggregates platform-wide developer counts, country coverage,
   * and average/max impact scores in a single scan.
   */
  async getPlatformPulseStats(): Promise<PlatformPulseRow> {
    const client = getPool();
    const result = await client.query<{
      total_developers: number | string;
      active_countries: number | string;
      avg_repo_score: number | string;
      avg_pr_score: number | string;
      avg_contribution_score: number | string;
      avg_final_score: number | string;
      max_final_score: number | string;
    }>(
      `SELECT
        COUNT(*)::int AS total_developers,
        COUNT(DISTINCT country) FILTER (WHERE country IS NOT NULL AND country <> '')::int AS active_countries,
        COALESCE(AVG(repo_score), 0)::float AS avg_repo_score,
        COALESCE(AVG(pr_score), 0)::float AS avg_pr_score,
        COALESCE(AVG(contribution_score), 0)::float AS avg_contribution_score,
        COALESCE(AVG(final_score), 0)::float AS avg_final_score,
        COALESCE(MAX(final_score), 0)::int AS max_final_score
       FROM github_users`,
    );

    const row = result.rows[0];
    return {
      total_developers: Number(row?.total_developers) || 0,
      active_countries: Number(row?.active_countries) || 0,
      avg_repo_score: Number(row?.avg_repo_score) || 0,
      avg_pr_score: Number(row?.avg_pr_score) || 0,
      avg_contribution_score: Number(row?.avg_contribution_score) || 0,
      avg_final_score: Number(row?.avg_final_score) || 0,
      max_final_score: Number(row?.max_final_score) || 0,
    };
  }

  /**
   * Returns top-scoring indexed developers globally across all countries.
   */
  async getTopGlobalDevelopers(limit: number = 10): Promise<GlobalTopDeveloperRow[]> {
    const client = getPool();
    const safeLimit = clampLimit(limit);
    const result = await client.query<GlobalTopDeveloperRow>(
      `SELECT
        username, name, avatar_url, country,
        repo_score, pr_score, contribution_score, final_score
       FROM github_users
       ORDER BY final_score DESC, username ASC
       LIMIT $1`,
      [safeLimit],
    );
    return result.rows.map((row) => ({
      ...row,
      repo_score: Number(row.repo_score) || 0,
      pr_score: Number(row.pr_score) || 0,
      contribution_score: Number(row.contribution_score) || 0,
      final_score: Number(row.final_score) || 0,
    }));
  }

  /**
   * Returns top countries ranked by total impact score and developer count,
   * including each country's #1 top developer.
   */
  async getTopCountriesStats(limit: number = 24): Promise<TopCountryStatRow[]> {
    const client = getPool();
    const safeLimit = clampLimit(limit, 24);
    const result = await client.query<{
      country: string;
      developer_count: number | string;
      total_score: number | string;
      avg_repo_score: number | string;
      avg_pr_score: number | string;
      avg_contribution_score: number | string;
      avg_final_score: number | string;
      max_final_score: number | string;
      leader_username: string;
      leader_name: string | null;
      leader_avatar_url: string | null;
      leader_repo_score: number | string;
      leader_pr_score: number | string;
      leader_contribution_score: number | string;
      leader_final_score: number | string;
    }>(
      `WITH country_agg AS (
         SELECT
           country,
           COUNT(*)::int AS developer_count,
           COALESCE(SUM(final_score), 0)::float8 AS total_score,
           COALESCE(AVG(repo_score), 0)::float8 AS avg_repo_score,
           COALESCE(AVG(pr_score), 0)::float8 AS avg_pr_score,
           COALESCE(AVG(contribution_score), 0)::float8 AS avg_contribution_score,
           COALESCE(AVG(final_score), 0)::float8 AS avg_final_score,
           COALESCE(MAX(final_score), 0)::int AS max_final_score
         FROM github_users
         WHERE country IS NOT NULL AND country <> ''
         GROUP BY country
       ),
       country_leaders AS (
         SELECT DISTINCT ON (country)
           country,
           username AS leader_username,
           name AS leader_name,
           avatar_url AS leader_avatar_url,
           repo_score AS leader_repo_score,
           pr_score AS leader_pr_score,
           contribution_score AS leader_contribution_score,
           final_score AS leader_final_score
         FROM github_users
         WHERE country IS NOT NULL AND country <> ''
         ORDER BY country, final_score DESC, updated_at DESC, username ASC
       )
       SELECT
         ca.country,
         ca.developer_count,
         ca.total_score,
         ca.avg_repo_score,
         ca.avg_pr_score,
         ca.avg_contribution_score,
         ca.avg_final_score,
         ca.max_final_score,
         cl.leader_username,
         cl.leader_name,
         cl.leader_avatar_url,
         cl.leader_repo_score,
         cl.leader_pr_score,
         cl.leader_contribution_score,
         cl.leader_final_score
       FROM country_agg ca
       JOIN country_leaders cl ON cl.country = ca.country
       ORDER BY ca.total_score DESC, ca.developer_count DESC, ca.country ASC
       LIMIT $1`,
      [safeLimit],
    );
    return result.rows.map((row) => ({
      country: row.country,
      developer_count: Number(row.developer_count) || 0,
      total_score: Number(row.total_score) || 0,
      avg_repo_score: Number(row.avg_repo_score) || 0,
      avg_pr_score: Number(row.avg_pr_score) || 0,
      avg_contribution_score: Number(row.avg_contribution_score) || 0,
      avg_final_score: Number(row.avg_final_score) || 0,
      max_final_score: Number(row.max_final_score) || 0,
      leader_username: row.leader_username,
      leader_name: row.leader_name ?? null,
      leader_avatar_url: row.leader_avatar_url ?? "",
      leader_repo_score: Number(row.leader_repo_score) || 0,
      leader_pr_score: Number(row.leader_pr_score) || 0,
      leader_contribution_score: Number(row.leader_contribution_score) || 0,
      leader_final_score: Number(row.leader_final_score) || 0,
    }));
  }

  // ── System logs & observability ─────────────────────────────────────

  async upsertSystemLog(params: UpsertSystemLogParams): Promise<void> {
    const client = getPool();
    const truncatedMessage = params.message.slice(0, 1000);
    const detailsJson = JSON.stringify(params.details ?? {});

    await client.query(
      `
      INSERT INTO system_logs (
        fingerprint, kind, source, level, status,
        route_or_job, error_code, stage, message,
        request_id, run_id, occurrence_count, duration_ms, details,
        first_seen_at, last_seen_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9,
        $10, $11, 1, $12, $13::jsonb,
        NOW(), NOW()
      )
      ON CONFLICT (fingerprint) DO UPDATE SET
        kind             = EXCLUDED.kind,
        source           = EXCLUDED.source,
        level            = EXCLUDED.level,
        status           = CASE
          WHEN EXCLUDED.kind = 'cron_run' THEN EXCLUDED.status
          ELSE 'open'
        END,
        route_or_job     = EXCLUDED.route_or_job,
        error_code       = EXCLUDED.error_code,
        stage            = EXCLUDED.stage,
        message          = EXCLUDED.message,
        request_id       = COALESCE(EXCLUDED.request_id, system_logs.request_id),
        run_id           = COALESCE(EXCLUDED.run_id, system_logs.run_id),
        occurrence_count = CASE
          WHEN EXCLUDED.kind = 'cron_run' THEN 1
          ELSE system_logs.occurrence_count + 1
        END,
        duration_ms      = COALESCE(EXCLUDED.duration_ms, system_logs.duration_ms),
        details          = EXCLUDED.details,
        last_seen_at     = NOW()
      `,
      [
        params.fingerprint,
        params.kind,
        params.source,
        params.level,
        params.status,
        params.routeOrJob,
        params.errorCode ?? null,
        params.stage ?? null,
        truncatedMessage,
        params.requestId ?? null,
        params.runId ?? null,
        params.durationMs ?? null,
        detailsJson,
      ],
    );
  }

  async querySystemLogs(filters: SystemLogQueryFilters = {}): Promise<SystemLogRow[]> {
    const client = getPool();
    const hours = Math.max(1, Math.min(720, filters.hours ?? 24));
    const limit = Math.max(1, Math.min(200, filters.limit ?? 50));

    const conditions: string[] = [`last_seen_at >= NOW() - ($1 || ' hours')::INTERVAL`];
    const params: unknown[] = [hours];

    if (filters.kind) {
      params.push(filters.kind);
      conditions.push(`kind = $${params.length}`);
    }
    if (filters.source) {
      params.push(filters.source);
      conditions.push(`source = $${params.length}`);
    }
    if (filters.errorCode) {
      params.push(filters.errorCode);
      conditions.push(`error_code = $${params.length}`);
    }
    if (filters.level) {
      params.push(filters.level);
      conditions.push(`level = $${params.length}`);
    }
    if (filters.status) {
      params.push(filters.status);
      conditions.push(`status = $${params.length}`);
    }

    params.push(limit);

    const result = await client.query<SystemLogRow>(
      `SELECT
        id, fingerprint, kind, source, level, status,
        route_or_job, error_code, stage, message,
        request_id, run_id, occurrence_count, duration_ms, details,
        first_seen_at, last_seen_at
       FROM system_logs
       WHERE ${conditions.join(" AND ")}
       ORDER BY last_seen_at DESC
       LIMIT $${params.length}`,
      params,
    );
    return result.rows;
  }

  async getObservabilitySummary(hours: number = 24): Promise<ObservabilitySummary> {
    const client = getPool();
    const safeHours = Math.max(1, Math.min(720, hours));

    const [aggResult, lastCronResult] = await Promise.all([
      client.query<{
        error_code: string | null;
        source: string;
        level: string;
        group_count: string;
        occurrence_sum: string;
      }>(
        `SELECT
          COALESCE(error_code, 'UNCLASSIFIED') AS error_code,
          source,
          level,
          COUNT(*)::text AS group_count,
          COALESCE(SUM(occurrence_count), 0)::text AS occurrence_sum
         FROM system_logs
         WHERE kind != 'cron_run'
           AND status = 'open'
           AND last_seen_at >= NOW() - ($1 || ' hours')::INTERVAL
         GROUP BY COALESCE(error_code, 'UNCLASSIFIED'), source, level`,
        [safeHours],
      ),
      client.query<SystemLogRow>(
        `SELECT
          id, fingerprint, kind, source, level, status,
          route_or_job, error_code, stage, message,
          request_id, run_id, occurrence_count, duration_ms, details,
          first_seen_at, last_seen_at
         FROM system_logs
         WHERE kind = 'cron_run'
         ORDER BY last_seen_at DESC
         LIMIT 1`,
      ),
    ]);

    const byCode: Record<string, { groups: number; occurrences: number }> = {};
    const bySource: Record<string, { groups: number; occurrences: number }> = {};
    const byLevel: Record<string, { groups: number; occurrences: number }> = {};
    let totalGroups = 0;
    let totalOccurrences = 0;

    for (const row of aggResult.rows) {
      const groups = Number(row.group_count) || 0;
      const occurrences = Number(row.occurrence_sum) || 0;
      const codeKey = row.error_code || "UNCLASSIFIED";

      totalGroups += groups;
      totalOccurrences += occurrences;

      byCode[codeKey] = {
        groups: (byCode[codeKey]?.groups ?? 0) + groups,
        occurrences: (byCode[codeKey]?.occurrences ?? 0) + occurrences,
      };
      bySource[row.source] = {
        groups: (bySource[row.source]?.groups ?? 0) + groups,
        occurrences: (bySource[row.source]?.occurrences ?? 0) + occurrences,
      };
      byLevel[row.level] = {
        groups: (byLevel[row.level]?.groups ?? 0) + groups,
        occurrences: (byLevel[row.level]?.occurrences ?? 0) + occurrences,
      };
    }

    return {
      windowHours: safeHours,
      totalGroups,
      totalOccurrences,
      byCode,
      bySource,
      byLevel,
      lastCronRun: lastCronResult.rows[0] ?? null,
    };
  }

  async updateSystemLogStatus(fingerprint: string, status: "open" | "resolved"): Promise<boolean> {
    const client = getPool();
    const result = await client.query(
      `UPDATE system_logs
       SET status = $2
       WHERE fingerprint = $1 AND kind != 'cron_run'`,
      [fingerprint, status],
    );
    return (result.rowCount ?? 0) > 0;
  }

  async pruneSystemLogs(options?: {
    errorRetentionDays?: number;
    cronRetentionDays?: number;
  }): Promise<{ deletedErrors: number; deletedCronRuns: number }> {
    const client = getPool();
    const errorDays = Math.max(1, options?.errorRetentionDays ?? 60);
    const cronDays = Math.max(1, options?.cronRetentionDays ?? 90);

    const [errResult, cronResult] = await Promise.all([
      client.query(
        `DELETE FROM system_logs
         WHERE kind != 'cron_run'
           AND last_seen_at < NOW() - ($1 || ' days')::INTERVAL`,
        [errorDays],
      ),
      client.query(
        `DELETE FROM system_logs
         WHERE kind = 'cron_run'
           AND last_seen_at < NOW() - ($1 || ' days')::INTERVAL`,
        [cronDays],
      ),
    ]);

    return {
      deletedErrors: errResult.rowCount ?? 0,
      deletedCronRuns: cronResult.rowCount ?? 0,
    };
  }

  // ── Health check ────────────────────────────────────────────────────

  async ping(): Promise<boolean> {
    try {
      const client = getPool();
      await client.query("SELECT 1");
      return true;
    } catch {
      return false;
    }
  }
}

// ─── Singleton export ──────────────────────────────────────────────────

let defaultStore: DatabaseStore | undefined;

export function getDatabaseStore(): DatabaseStore {
  if (!defaultStore) {
    defaultStore = new DatabaseStore();
  }
  return defaultStore;
}
