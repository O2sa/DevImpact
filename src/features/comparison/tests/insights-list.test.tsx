// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { InsightsList } from "../components/insights-list";
import type { CompareInsights } from "../types";
import type { UserResult } from "@/features/developer";

vi.mock("@/components/providers/language-provider", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
  }),
}));

function createUser(overrides: Partial<UserResult> & Pick<UserResult, "username">): UserResult {
  return {
    username: overrides.username,
    name: overrides.name ?? overrides.username,
    avatarUrl: overrides.avatarUrl ?? "",
    repoScore: overrides.repoScore ?? 0,
    prScore: overrides.prScore ?? 0,
    contributionScore: overrides.contributionScore ?? 0,
    finalScore: overrides.finalScore ?? 0,
    topRepos: overrides.topRepos ?? [],
    topPullRequests: overrides.topPullRequests ?? [],
  };
}

const insights: CompareInsights = {
  summary: "summary",
  keyDifferences: [],
  user1Strengths: [],
  user2Strengths: [],
  recommendations: { user1: [], user2: [] },
  confidenceNote: "note",
};

function strengthSection(heading: string) {
  const title = screen.getByRole("heading", { name: heading });
  const section = title.closest("section");
  if (!section) {
    throw new Error(`Missing section for ${heading}`);
  }
  return within(section);
}

describe("InsightsList tie handling", () => {
  afterEach(() => {
    cleanup();
  });

  test("does not award category strengths or recommendations when scores are tied", () => {
    const user1 = createUser({
      username: "alice",
      name: "Alice",
      repoScore: 10,
      prScore: 0,
      contributionScore: 5,
      finalScore: 15,
    });
    const user2 = createUser({
      username: "bob",
      name: "Bob",
      repoScore: 10,
      prScore: 0,
      contributionScore: 5,
      finalScore: 15,
    });

    render(<InsightsList insights={insights} user1={user1} user2={user2} />);

    expect(screen.getByText("banner.tie")).toBeTruthy();
    expect(screen.getByText("insights.equal.repo")).toBeTruthy();
    expect(screen.getByText("insights.equal.pr")).toBeTruthy();
    expect(screen.getByText("insights.equal.contribution")).toBeTruthy();

    expect(screen.queryByText("insights.strength.repo")).toBeNull();
    expect(screen.queryByText("insights.strength.pr")).toBeNull();
    expect(screen.queryByText("insights.strength.contribution")).toBeNull();
    expect(screen.queryByText("insights.recommendation.repo")).toBeNull();
    expect(screen.queryByText("insights.recommendation.pr")).toBeNull();
    expect(screen.queryByText("insights.recommendation.contribution")).toBeNull();

    expect(screen.getAllByText("insights.strength.balanced")).toHaveLength(2);
    expect(screen.getAllByText("insights.recommendation.maintain")).toHaveLength(2);
  });

  test("awards strengths only when a developer strictly leads a category", () => {
    const user1 = createUser({
      username: "alice",
      name: "Alice",
      repoScore: 20,
      prScore: 4,
      contributionScore: 8,
      finalScore: 32,
    });
    const user2 = createUser({
      username: "bob",
      name: "Bob",
      repoScore: 10,
      prScore: 4,
      contributionScore: 12,
      finalScore: 26,
    });

    render(<InsightsList insights={insights} user1={user1} user2={user2} />);

    const aliceStrengths = strengthSection("Alice");
    const bobStrengths = strengthSection("Bob");

    expect(aliceStrengths.getByText("insights.strength.repo")).toBeTruthy();
    expect(aliceStrengths.queryByText("insights.strength.pr")).toBeNull();
    expect(aliceStrengths.queryByText("insights.strength.contribution")).toBeNull();

    expect(bobStrengths.getByText("insights.strength.contribution")).toBeTruthy();
    expect(bobStrengths.queryByText("insights.strength.repo")).toBeNull();
    expect(bobStrengths.queryByText("insights.strength.pr")).toBeNull();

    expect(screen.getByText("insights.repo.leader")).toBeTruthy();
    expect(screen.getByText("insights.equal.pr")).toBeTruthy();
    expect(screen.getByText("insights.contribution.leaderDetailed")).toBeTruthy();

    expect(screen.getByText("insights.recommendation.repo")).toBeTruthy();
    expect(screen.getByText("insights.recommendation.contribution")).toBeTruthy();
    expect(screen.queryByText("insights.recommendation.pr")).toBeNull();
  });

  test("returns null when required comparison data is missing", () => {
    const { container } = render(<InsightsList />);
    expect(container.firstChild).toBeNull();
  });
});
