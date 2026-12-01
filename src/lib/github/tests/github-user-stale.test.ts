import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { GitHubUserData } from "../types";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  execute: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  getDatabaseStore: () => ({
    getUser: mocks.getUser,
  }),
}));

vi.mock("../github-graphql-client", () => {
  class MockGitHubGraphQLClient {
    execute = mocks.execute;
  }
  return {
    GitHubGraphQLClient: MockGitHubGraphQLClient,
  };
});

import { getUserData } from "../github-client";

function makeRawUser(name: string): GitHubUserData {
  return {
    login: "torvalds",
    name,
    avatarUrl: "https://example.com/avatar.png",
    location: "Portland, OR",
    repos: [],
    pullRequests: [],
    issues: [],
    discussions: [],
  };
}

describe("getUserData PostgreSQL staleness with updated_at and GITHUB_USER_STALE_DAYS", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("GITHUB_TOKEN", "test-token");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("returns DB record without calling GitHub when updated_at is within GITHUB_USER_STALE_DAYS", async () => {
    vi.stubEnv("GITHUB_USER_STALE_DAYS", "10");

    mocks.getUser.mockResolvedValueOnce({
      username: "torvalds",
      raw_data: makeRawUser("Cached From DB"),
      stale_after: new Date(Date.now() - 86_400_000), // ignored when updated_at is fresh
      updated_at: new Date(Date.now() - 5 * 86_400_000),
    });

    const result = await getUserData("torvalds", { cacheInRedis: false });

    expect(result.name).toBe("Cached From DB");
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  test("fetches fresh data from GitHub when updated_at exceeds GITHUB_USER_STALE_DAYS", async () => {
    vi.stubEnv("GITHUB_USER_STALE_DAYS", "7");

    mocks.getUser.mockResolvedValueOnce({
      username: "torvalds",
      raw_data: makeRawUser("Stale In DB"),
      stale_after: new Date(Date.now() + 30 * 86_400_000), // ignored when updated_at is stale
      updated_at: new Date(Date.now() - 8 * 86_400_000),
    });

    mocks.execute.mockImplementation(async ({ operationName }: { operationName: string }) => {
      if (operationName === "FetchUser") {
        return {
          user: {
            login: "torvalds",
            name: "Fresh From GitHub",
            avatarUrl: "https://example.com/avatar.png",
            location: "Portland, OR",
            repositories: { nodes: [] },
            contributionsCollection: {
              totalCommitContributions: 0,
              totalPullRequestContributions: 0,
              totalIssueContributions: 0,
            },
          },
        };
      }
      if (operationName === "FetchUserPullRequests") {
        return { pullRequests: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } } };
      }
      if (operationName === "FetchUserIssues") {
        return { issues: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } } };
      }
      if (operationName === "FetchUserDiscussions") {
        return { discussions: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } } };
      }
      throw new Error(`Unexpected operation: ${operationName}`);
    });

    const result = await getUserData("torvalds", { cacheInRedis: false });

    expect(result.name).toBe("Fresh From GitHub");
    expect(mocks.execute).toHaveBeenCalledTimes(4);
  });
});
