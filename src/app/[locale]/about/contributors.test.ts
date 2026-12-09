import { afterEach, describe, expect, test, vi } from "vitest";
import { getBuildTimeContributors, parseGitHubRepoSlug } from "./contributors";

describe("parseGitHubRepoSlug", () => {
  test("parses owner and repo from standard GitHub URL", () => {
    expect(parseGitHubRepoSlug("https://github.com/O2sa/DevImpact")).toEqual({
      owner: "O2sa",
      repo: "DevImpact",
    });
    expect(parseGitHubRepoSlug("https://github.com/octocat/hello-world.git/")).toEqual({
      owner: "octocat",
      repo: "hello-world",
    });
  });

  test("falls back to O2sa/DevImpact when url is missing or invalid", () => {
    expect(parseGitHubRepoSlug(undefined)).toEqual({ owner: "O2sa", repo: "DevImpact" });
    expect(parseGitHubRepoSlug("not-a-url")).toEqual({ owner: "O2sa", repo: "DevImpact" });
    expect(parseGitHubRepoSlug("https://example.com/only-one-part")).toEqual({
      owner: "O2sa",
      repo: "DevImpact",
    });
  });
});

describe("getBuildTimeContributors", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("fetches contributors, filters out bots, sorts descending, and sends token when provided", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          login: "dependabot[bot]",
          avatar_url: "https://avatars.githubusercontent.com/in/29110?v=4",
          contributions: 99,
          type: "Bot",
        },
        {
          login: "alice",
          avatar_url: "https://avatars.githubusercontent.com/u/1?v=4",
          contributions: 12,
          type: "User",
        },
        {
          login: "O2sa",
          avatar_url: "https://avatars.githubusercontent.com/u/2?v=4",
          contributions: 168,
          type: "User",
        },
      ],
    });

    const result = await getBuildTimeContributors({
      repoUrl: "https://github.com/O2sa/DevImpact",
      token: "ghp_test_token",
      fetchFn: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.github.com/repos/O2sa/DevImpact/contributors?per_page=100");
    expect(init.cache).toBe("force-cache");
    expect(init.headers.Authorization).toBe("Bearer ghp_test_token");

    expect(result).toEqual([
      {
        login: "O2sa",
        avatarUrl: "https://avatars.githubusercontent.com/u/2?v=4",
        contributions: 168,
      },
      {
        login: "alice",
        avatarUrl: "https://avatars.githubusercontent.com/u/1?v=4",
        contributions: 12,
      },
    ]);
  });

  test("returns empty list gracefully on non-OK HTTP response or network error", async () => {
    const httpErrorFetch = vi.fn().mockResolvedValue({ ok: false, status: 403 });
    await expect(getBuildTimeContributors({ fetchFn: httpErrorFetch })).resolves.toEqual([]);

    const networkErrorFetch = vi.fn().mockRejectedValue(new Error("Network down"));
    await expect(getBuildTimeContributors({ fetchFn: networkErrorFetch })).resolves.toEqual([]);
  });
});
