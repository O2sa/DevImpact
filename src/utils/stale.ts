export const DEFAULT_GITHUB_USER_STALE_DAYS = 14;
export const MS_PER_DAY = 86_400_000;

/**
 * Reads a positive integer environment variable, falling back when missing or invalid.
 */
export function getPositiveEnvInt(key: string, fallback: number): number {
  const raw = process.env[key]?.trim();
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Resolves the configured GitHub user stale window (in days) from GITHUB_USER_STALE_DAYS.
 */
export function getGitHubUserStaleDays(): number {
  return getPositiveEnvInt("GITHUB_USER_STALE_DAYS", DEFAULT_GITHUB_USER_STALE_DAYS);
}

/**
 * Checks whether a cached/persisted user record is still fresh given its `updated_at`
 * timestamp and the stale window in days.
 */
export function isUserDataFresh(
  updatedAt: Date | string | number | null | undefined,
  staleDays: number = getGitHubUserStaleDays(),
  nowMs: number = Date.now(),
): boolean {
  if (updatedAt === null || updatedAt === undefined) {
    return false;
  }

  const updatedMs = updatedAt instanceof Date ? updatedAt.getTime() : new Date(updatedAt).getTime();
  if (!Number.isFinite(updatedMs)) {
    return false;
  }

  return nowMs - updatedMs < staleDays * MS_PER_DAY;
}
