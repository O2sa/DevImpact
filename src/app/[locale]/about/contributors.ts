export type AboutContributor = {
  login: string;
  avatarUrl: string;
  contributions: number;
};

type GitHubContributorApiEntry = {
  login?: string;
  avatar_url?: string;
  contributions?: number;
  type?: string;
};

type FetchLike = (input: string, init?: RequestInit) => Promise<Pick<Response, "ok" | "json">>;

const DEFAULT_REPO_SLUG = { owner: "O2sa", repo: "DevImpact" } as const;
const CONTRIBUTORS_FETCH_TIMEOUT_MS = 4000;

/**
 * Extracts GitHub `owner` and `repo` from a repository URL, falling back to `O2sa/DevImpact`.
 */
export function parseGitHubRepoSlug(repoUrl?: string): { owner: string; repo: string } {
  const trimmed = repoUrl?.trim();
  if (!trimmed) {
    return { ...DEFAULT_REPO_SLUG };
  }

  try {
    const parsed = new URL(trimmed);
    const segments = parsed.pathname.split("/").filter(Boolean);
    if (segments.length >= 2) {
      const owner = segments[0];
      const repo = segments[1].replace(/\.git$/i, "");
      if (owner && repo) {
        return { owner, repo };
      }
    }
  } catch {
    // Fall back to default repository when URL cannot be parsed.
  }

  return { ...DEFAULT_REPO_SLUG };
}

/**
 * Fetches repository contributors at build time (`cache: "force-cache"`), filtering out bots
 * and degrading gracefully to an empty list when GitHub is unreachable.
 */
export async function getBuildTimeContributors(options?: {
  repoUrl?: string;
  token?: string;
  fetchFn?: FetchLike;
}): Promise<AboutContributor[]> {
  const repoUrl = options?.repoUrl ?? process.env.NEXT_PUBLIC_GITHUB_REPO_URL;
  const token = options?.token ?? process.env.GITHUB_TOKEN;
  const fetchFn = options?.fetchFn ?? fetch;

  const { owner, repo } = parseGitHubRepoSlug(repoUrl);
  const endpoint = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contributors?per_page=100`;

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "DevImpact-Build",
  };
  if (token?.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CONTRIBUTORS_FETCH_TIMEOUT_MS);

  try {
    const response = await fetchFn(endpoint, {
      headers,
      cache: "force-cache",
      signal: controller.signal,
    });

    if (!response.ok) {
      return [];
    }

    const payload = (await response.json()) as unknown;
    if (!Array.isArray(payload)) {
      return [];
    }

    return payload
      .filter(
        (
          entry,
        ): entry is Required<Pick<GitHubContributorApiEntry, "login">> &
          GitHubContributorApiEntry => {
          if (!entry || typeof entry !== "object") return false;
          const candidate = entry as GitHubContributorApiEntry;
          if (typeof candidate.login !== "string" || !candidate.login.trim()) return false;
          if (candidate.type && candidate.type !== "User") return false;
          if (candidate.login.toLowerCase().endsWith("[bot]")) return false;
          return typeof candidate.contributions === "number" && candidate.contributions > 0;
        },
      )
      .map((entry) => ({
        login: entry.login,
        avatarUrl: typeof entry.avatar_url === "string" ? entry.avatar_url : "",
        contributions: entry.contributions ?? 0,
      }))
      .sort((a, b) => b.contributions - a.contributions);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}
