// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { LeaderboardTable } from "../components/leaderboard-table";

// Mock Next.js Link
vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    prefetch: _prefetch,
    ...props
  }: {
    children: React.ReactNode;
    href: string;
    prefetch?: boolean;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

// Mock translations
vi.mock("@/components/providers/language-provider", () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, string | number>) => {
      const translations: Record<string, string> = {
        "leaderboard.title": "Leaderboard",
        "leaderboard.description": "Leaderboard description",
        "leaderboard.developer": "Developer",
        "leaderboard.impactRank": "Impact Rank",
        "leaderboard.search": "Search",
        "leaderboard.partialErrors": "Partial Errors",
        "leaderboard.noDevelopersSearch": 'No developers found matching "{query}".',
        "leaderboard.clearSearch": "Clear search",
        "leaderboard.pagination": "Showing {from}–{to} of {total}",
        "leaderboard.previous": "Previous",
        "leaderboard.next": "Next",
        "comparison.final.score": "Final Score",
        "comparison.repo.score": "Repo Score",
        "comparison.pr.score": "PR Score",
        "comparison.contribution.score": "Contribution Score",
        "a11y.openProfile": "Open profile",
      };

      const template = translations[key] ?? key;
      if (!params) return template;
      return Object.keys(params).reduce(
        (acc, k) => acc.split(`{${k}}`).join(String(params[k])),
        template,
      );
    },
  }),
}));

// Mock Avatar
vi.mock("@/components/ui", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    Avatar: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
  };
});

// Mock Tooltip components
vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

describe("LeaderboardTable sorting", () => {
  afterEach(() => {
    cleanup();
  });

  const users = [
    {
      username: "alice",
      name: "Alice",
      avatarUrl: "https://example.com/alice.png",
      impactRank: 1,
      finalScore: 80,
      repoScore: 30,
      prScore: 20,
      contributionScore: 40,
    },
    {
      username: "bob",
      name: "Bob",
      avatarUrl: "https://example.com/bob.png",
      impactRank: 2,
      finalScore: 90,
      repoScore: 90,
      prScore: 10,
      contributionScore: 30,
    },
    {
      username: "charlie",
      name: "Charlie",
      avatarUrl: "https://example.com/charlie.png",
      impactRank: 3,
      finalScore: 70,
      repoScore: 50,
      prScore: 80,
      contributionScore: 20,
    },
  ];

  const renderLeaderboard = () =>
    render(
      <LeaderboardTable
        users={users}
        failedUsers={[]}
        title="Global"
        totalFromSource={3}
        usersProcessed={3}
      />,
    );

  test("renders users in default Impact Rank order", () => {
    renderLeaderboard();

    const rows = screen.getAllByRole("row").slice(1);

    expect(rows[0].textContent).toContain("Alice");
    expect(rows[1].textContent).toContain("Bob");
    expect(rows[2].textContent).toContain("Charlie");
  });

  // Small helper so each test is one line of intent
  const displayedNames = () =>
    screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => row.textContent ?? "");

  const expectOrder = (names: string[]) => {
    const rows = displayedNames();
    names.forEach((name, i) => expect(rows[i]).toContain(name));
  };

  test("sorts users by Repo Score highest-first on first click", async () => {
    const user = userEvent.setup();
    renderLeaderboard();

    await user.click(screen.getByRole("button", { name: /repo score/i }));

    expectOrder(["Bob", "Charlie", "Alice"]); // 90, 50, 30
  });

  test("sorts users by Repo Score lowest-first on second click", async () => {
    const user = userEvent.setup();
    renderLeaderboard();

    const button = screen.getByRole("button", { name: /repo score/i });
    await user.click(button); // descending
    await user.click(button); // ascending

    expectOrder(["Alice", "Charlie", "Bob"]); // 30, 50, 90
  });

  test("sorts users by PR Score highest-first", async () => {
    const user = userEvent.setup();
    renderLeaderboard();

    await user.click(screen.getByRole("button", { name: /pr score/i }));

    expectOrder(["Charlie", "Alice", "Bob"]); // 80, 20, 10
  });

  test("sorts users by Final Score highest-first", async () => {
    const user = userEvent.setup();
    renderLeaderboard();

    await user.click(screen.getByRole("button", { name: /final score/i }));

    expectOrder(["Bob", "Alice", "Charlie"]); // 90, 80, 70
  });

  test("sorts users by Contribution Score highest-first", async () => {
    const user = userEvent.setup();
    renderLeaderboard();

    await user.click(screen.getByRole("button", { name: /contribution score/i }));

    expectOrder(["Alice", "Bob", "Charlie"]); // 40, 30, 20
  });

  test("reverses Impact Rank when its header is clicked", async () => {
    const user = userEvent.setup();
    renderLeaderboard();

    await user.click(screen.getByRole("button", { name: /impact rank/i }));

    expectOrder(["Charlie", "Bob", "Alice"]);
  });

  test("filters first, then sorts the filtered users", async () => {
    const user = userEvent.setup();
    renderLeaderboard();

    await user.type(screen.getByPlaceholderText("Search"), "li"); // Alice, Charlie
    await user.click(screen.getByRole("button", { name: /pr score/i }));

    const rows = displayedNames();
    expect(rows).toHaveLength(2);
    expectOrder(["Charlie", "Alice"]);
  });

  test("sets aria-sort correctly", async () => {
    const user = userEvent.setup();
    renderLeaderboard();

    const repoButton = screen.getByRole("button", { name: /repo score/i });
    const repoHeader = repoButton.closest("th");
    const rankHeader = screen.getByRole("button", { name: /impact rank/i }).closest("th");

    expect(rankHeader?.getAttribute("aria-sort")).toBe("ascending");
    expect(repoHeader?.getAttribute("aria-sort")).toBe("none");

    await user.click(repoButton);
    expect(repoHeader?.getAttribute("aria-sort")).toBe("descending");
    expect(rankHeader?.getAttribute("aria-sort")).toBe("none");

    await user.click(repoButton);
    expect(repoHeader?.getAttribute("aria-sort")).toBe("ascending");
  });
});

describe("LeaderboardTable keyboard shortcuts", () => {
  afterEach(() => {
    cleanup();
  });

  const users = [
    {
      username: "alice",
      name: "Alice",
      avatarUrl: "",
      impactRank: 1,
      finalScore: 80,
      repoScore: 30,
      prScore: 20,
      contributionScore: 40,
    },
    {
      username: "bob",
      name: "Bob",
      avatarUrl: "",
      impactRank: 2,
      finalScore: 70,
      repoScore: 90,
      prScore: 10,
      contributionScore: 30,
    },
  ];

  const renderLeaderboard = () =>
    render(
      <LeaderboardTable
        users={users}
        failedUsers={[]}
        title="Global"
        totalFromSource={2}
        usersProcessed={2}
      />,
    );

  test("pressing / focuses the search input", async () => {
    const user = userEvent.setup();
    renderLeaderboard();

    const search = screen.getByPlaceholderText("Search");
    expect(document.activeElement).not.toBe(search);

    await user.keyboard("/");

    expect(document.activeElement).toBe(search);
    expect((search as HTMLInputElement).value).toBe("");
  });

  test("Escape clears the search first, then leaves the input", async () => {
    const user = userEvent.setup();
    renderLeaderboard();

    const search = screen.getByPlaceholderText("Search") as HTMLInputElement;
    await user.type(search, "bob");
    expect(screen.getAllByRole("row")).toHaveLength(2);

    await user.keyboard("{Escape}");
    expect(search.value).toBe("");
    expect(document.activeElement).toBe(search);
    expect(screen.getAllByRole("row")).toHaveLength(3);

    await user.keyboard("{Escape}");
    expect(document.activeElement).not.toBe(search);
  });
});

describe("LeaderboardTable empty search state", () => {
  afterEach(() => {
    cleanup();
  });

  const users = [
    {
      username: "alice",
      name: "Alice",
      avatarUrl: "https://example.com/alice.png",
      impactRank: 1,
      finalScore: 80,
      repoScore: 30,
      prScore: 20,
      contributionScore: 40,
    },
  ];

  const renderLeaderboard = () =>
    render(
      <LeaderboardTable
        users={users}
        failedUsers={[]}
        title="Global"
        totalFromSource={1}
        usersProcessed={1}
      />,
    );

  test("shows empty search state when query matches no developers", async () => {
    const user = userEvent.setup();
    renderLeaderboard();

    const searchInput = screen.getByPlaceholderText("Search");
    await user.type(searchInput, "nonexistent");

    expect(screen.getByText('No developers found matching "nonexistent".')).toBeDefined();
    expect(screen.getByRole("button", { name: /clear search/i })).toBeDefined();
  });

  test("clicking clear search resets the search input and restores developers", async () => {
    const user = userEvent.setup();
    renderLeaderboard();

    const searchInput = screen.getByPlaceholderText("Search") as HTMLInputElement;
    await user.type(searchInput, "nonexistent");

    const clearButton = screen.getByRole("button", { name: /clear search/i });
    await user.click(clearButton);

    expect(searchInput.value).toBe("");
    expect(screen.getByText("Alice")).toBeDefined();
  });
});

describe("LeaderboardTable pagination", () => {
  afterEach(() => {
    cleanup();
  });

  const manyUsers = Array.from({ length: 150 }, (_, i) => ({
    username: `user${i + 1}`,
    name: `User ${i + 1}`,
    avatarUrl: `https://example.com/user${i + 1}.png`,
    impactRank: i + 1,
    finalScore: 200 - i,
    repoScore: 50,
    prScore: 30,
    contributionScore: 20,
  }));

  const renderMany = () =>
    render(
      <LeaderboardTable
        users={manyUsers}
        failedUsers={[]}
        title="Global"
        totalFromSource={150}
        usersProcessed={150}
      />,
    );

  test("renders 100 rows on page 1 and shows pagination controls", () => {
    renderMany();

    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(100);
    expect(screen.getByText("Showing 1–100 of 150")).toBeDefined();
    expect(screen.getByText("1 / 2")).toBeDefined();
  });

  test("navigates to next page and back to previous page", async () => {
    const user = userEvent.setup();
    renderMany();

    const nextBtn = screen.getByRole("button", { name: /next/i });
    const prevBtn = screen.getByRole("button", { name: /previous/i });

    expect(prevBtn.hasAttribute("disabled")).toBe(true);

    await user.click(nextBtn);

    const rowsPage2 = screen.getAllByRole("row").slice(1);
    expect(rowsPage2).toHaveLength(50);
    expect(screen.getByText("Showing 101–150 of 150")).toBeDefined();
    expect(screen.getByText("2 / 2")).toBeDefined();
    expect(nextBtn.hasAttribute("disabled")).toBe(true);

    await user.click(prevBtn);

    const rowsPage1 = screen.getAllByRole("row").slice(1);
    expect(rowsPage1).toHaveLength(100);
    expect(screen.getByText("Showing 1–100 of 150")).toBeDefined();
  });

  test("resets to page 1 when search query changes", async () => {
    const user = userEvent.setup();
    renderMany();

    await user.click(screen.getByRole("button", { name: /next/i }));
    expect(screen.getByText("2 / 2")).toBeDefined();

    const searchInput = screen.getByPlaceholderText("Search");
    await user.type(searchInput, "user");

    expect(screen.getByText("Showing 1–100 of 150")).toBeDefined();
  });

  test("renders canonical /user links without ?country", () => {
    render(
      <LeaderboardTable
        users={[
          {
            username: "alice",
            name: "Alice",
            avatarUrl: "https://example.com/alice.png",
            impactRank: 1,
            finalScore: 80,
            repoScore: 30,
            prScore: 20,
            contributionScore: 40,
          },
        ]}
        failedUsers={[]}
        title="Worldwide"
        totalFromSource={1}
        usersProcessed={1}
      />,
    );

    const profileLinks = screen.getAllByRole("link", { name: "Alice" });
    expect(profileLinks).toHaveLength(2);
    for (const link of profileLinks) {
      expect(link.getAttribute("href")).toBe("/user/alice");
    }
  });
});
