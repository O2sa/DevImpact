// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { ReactNode } from "react";
import { LanguageProvider } from "@/components/providers/language-provider";
import { COMPARISON_PRESETS } from "@/features/comparison/config/comparison-presets";
import type { HomeCountryStat, HomeDeveloperEntry, HomeObservatoryData } from "../types";
import { HomePageClient } from "..";
import { formatCompactDeveloperCount } from "../components/platform-pulse-strip";

const routerMocks = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  pathname: "/",
  searchParams: new URLSearchParams(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: routerMocks.push,
    replace: routerMocks.replace,
  }),
  usePathname: () => routerMocks.pathname,
  useSearchParams: () => routerMocks.searchParams,
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: ReactNode;
    href: string;
    prefetch?: boolean | "auto" | null;
    [key: string]: unknown;
  }) => {
    const anchorProps = { ...props };
    delete anchorProps.prefetch;
    return (
      <a href={href} {...anchorProps}>
        {children}
      </a>
    );
  },
}));

vi.mock("@/components/ui/avatar", () => ({
  Avatar: ({ src, alt, className }: { src?: string | null; alt: string; className?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src ?? ""} alt={alt} className={className} />
  ),
}));

function makeDeveloper(
  index: number,
  overrides: Partial<HomeDeveloperEntry> = {},
): HomeDeveloperEntry {
  const rank = index + 1;
  return {
    rank,
    username: `dev${rank}`,
    name: `Developer ${rank}`,
    avatarUrl: `https://avatars.githubusercontent.com/u/${rank}`,
    country: rank % 2 === 0 ? "egypt" : "united_states",
    countryTitle: rank % 2 === 0 ? "Egypt" : "United States",
    countryCode: rank % 2 === 0 ? "eg" : "us",
    repoScore: 80 - index * 3,
    prScore: 70 - index * 2,
    contributionScore: 50 - index,
    finalScore: 88 - index * 3,
    rawRepoScore: 400 - index * 20,
    rawPrScore: 500 - index * 25,
    rawContributionScore: 90 - index * 5,
    rawFinalScore: 1240 - index * 60,
    ...overrides,
  };
}

function makeCountry(index: number, overrides: Partial<HomeCountryStat> = {}): HomeCountryStat {
  const rank = index + 1;
  return {
    rank,
    country: `country_${rank}`,
    title: `Country ${rank}`,
    countryCode: "us",
    developerCount: 1000 - index * 50,
    totalScore: 500_000 - index * 20_000,
    avgFinalScore: 60 - index,
    rawAvgFinalScore: 220 - index * 5,
    rawMaxFinalScore: 1200 - index * 30,
    leader: {
      username: `leader_${rank}`,
      name: `Leader ${rank}`,
      avatarUrl: `https://avatars.githubusercontent.com/u/${100 + rank}`,
      finalScore: 90 - index,
      rawFinalScore: 1100 - index * 20,
    },
    ...overrides,
  };
}

function createSampleData(overrides: Partial<HomeObservatoryData> = {}): HomeObservatoryData {
  const topDevelopers = Array.from({ length: 10 }, (_, idx) =>
    makeDeveloper(idx, idx === 0 ? { username: "torvalds", name: "Linus Torvalds" } : {}),
  );

  const topCountries: HomeCountryStat[] = [
    makeCountry(0, {
      country: "united_states",
      title: "United States",
      countryCode: "us",
      totalScore: 900_000,
      developerCount: 3_000,
      rawAvgFinalScore: 200,
      avgFinalScore: 52,
      leader: {
        username: "us_lead",
        name: "US Lead",
        avatarUrl: "https://avatars.githubusercontent.com/u/101",
        finalScore: 88,
        rawFinalScore: 1240,
      },
    }),
    makeCountry(1, {
      country: "germany",
      title: "Germany",
      countryCode: "de",
      totalScore: 450_000,
      developerCount: 4_500,
      rawAvgFinalScore: 180,
      avgFinalScore: 48,
      leader: {
        username: "de_lead",
        name: "DE Lead",
        avatarUrl: "https://avatars.githubusercontent.com/u/102",
        finalScore: 84,
        rawFinalScore: 1050,
      },
    }),
    makeCountry(2, {
      country: "switzerland",
      title: "Switzerland",
      countryCode: "ch",
      totalScore: 250_000,
      developerCount: 600,
      rawAvgFinalScore: 410,
      avgFinalScore: 72,
      leader: {
        username: "ch_lead",
        name: "CH Lead",
        avatarUrl: "https://avatars.githubusercontent.com/u/103",
        finalScore: 91,
        rawFinalScore: 1320,
      },
    }),
    ...Array.from({ length: 9 }, (_, i) => makeCountry(i + 3)),
  ];

  return {
    pulse: {
      totalDevelopers: 43_520,
      activeCountries: 84,
      trackedCountries: 195,
      avgFinalScore: 50,
      peakFinalScore: 88,
      rawAvgFinalScore: 190,
      rawMaxFinalScore: 1_240,
    },
    topDevelopers,
    topCountries,
    generatedAt: "2026-12-10T00:00:00.000Z",
    isFallback: false,
    ...overrides,
  };
}

function renderHome(data = createSampleData(), locale: "en" | "ar" = "en") {
  return render(
    <LanguageProvider initialLocale={locale}>
      <HomePageClient data={data} />
    </LanguageProvider>,
  );
}

describe("HomePageClient", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routerMocks.pathname = "/";
    routerMocks.searchParams = new URLSearchParams();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  test("Hero Inspect validates empty input, focuses on '/' shortcut, and navigates to /user/torvalds", async () => {
    const user = userEvent.setup();
    renderHome();

    const inspectInput = screen.getByLabelText("GitHub username") as HTMLInputElement;
    const viewProfileButton = screen.getByRole("button", { name: "View Profile" });

    // Submitting blank shows validationInspectRequired, focuses input, and does not navigate
    await user.click(viewProfileButton);
    expect(screen.getByText("Enter a GitHub username to inspect.")).toBeInTheDocument();
    expect(routerMocks.push).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(inspectInput);

    // Move focus to tab button, then verify '/' focuses the inspect input
    const inspectTab = screen.getByRole("tab", { name: "Inspect Developer" });
    inspectTab.focus();
    expect(document.activeElement).toBe(inspectTab);
    await user.keyboard("/");
    expect(document.activeElement).toBe(inspectInput);

    // Pressing '/' while focused inside an input or textarea does not hijack focus
    await user.type(inspectInput, "/");
    expect(inspectInput.value).toBe("/");
    await user.clear(inspectInput);

    const textarea = document.createElement("textarea");
    document.body.appendChild(textarea);
    textarea.focus();
    await user.keyboard("/");
    expect(document.activeElement).toBe(textarea);
    textarea.remove();

    await user.type(inspectInput, "  torvalds  ");
    await user.click(viewProfileButton);

    expect(routerMocks.push).toHaveBeenCalledWith("/user/torvalds");
  });

  test("Hero Compare tab validates empty/same-user errors, swaps users, and navigates to /compare", async () => {
    const user = userEvent.setup();
    renderHome();

    const compareTab = screen.getByRole("tab", { name: "Compare Developers" });
    await user.click(compareTab);
    expect(compareTab).toHaveAttribute("aria-selected", "true");

    const user1Input = screen.getByLabelText("First username") as HTMLInputElement;
    const user2Input = screen.getByLabelText("Second username") as HTMLInputElement;
    const compareBtn = screen.getByRole("button", { name: "Compare" });

    // Empty validation
    await user.click(compareBtn);
    expect(screen.getByText("Enter both GitHub usernames to compare.")).toBeInTheDocument();
    expect(routerMocks.push).not.toHaveBeenCalled();

    // Same user validation (case-insensitive)
    await user.type(user1Input, "Torvalds");
    await user.type(user2Input, "torvalds");
    await user.click(compareBtn);
    expect(screen.getByText("Enter two different GitHub usernames.")).toBeInTheDocument();
    expect(routerMocks.push).not.toHaveBeenCalled();

    // Update second user and test swap
    await user.clear(user2Input);
    await user.type(user2Input, "gaearon");
    await user.click(screen.getByRole("button", { name: "Swap users" }));
    expect(user1Input.value).toBe("gaearon");
    expect(user2Input.value).toBe("Torvalds");

    // Swap back and submit
    await user.click(screen.getByRole("button", { name: "Swap users" }));
    await user.click(compareBtn);
    expect(routerMocks.push).toHaveBeenCalledWith("/compare?username=Torvalds&username=gaearon");
  });

  test("Hero quick comparison preset chips and Global Spotlight render expected links", () => {
    renderHome();

    for (const preset of COMPARISON_PRESETS) {
      const link = screen.getByRole("link", {
        name:
          preset.labelKey === "presets.evanVsAnthony"
            ? "Evan You vs Anthony Fu"
            : preset.labelKey === "presets.guillermoVsLee"
              ? "Guillermo Rauch vs Lee Robinson"
              : "Kent C. Dodds vs Theo Browne",
      });
      expect(link).toHaveAttribute(
        "href",
        `/compare?username=${preset.username1}&username=${preset.username2}`,
      );
    }

    // Global #1 Spotlight links
    expect(screen.getByText("Global Spotlight")).toBeInTheDocument();
    const spotlightRegion = screen.getByLabelText("Global Spotlight");
    expect(within(spotlightRegion).getByText("Linus Torvalds")).toBeInTheDocument();
    expect(within(spotlightRegion).getByText("@torvalds")).toBeInTheDocument();
    expect(within(spotlightRegion).getByRole("link", { name: "View Profile" })).toHaveAttribute(
      "href",
      "/user/torvalds",
    );
    expect(within(spotlightRegion).getByRole("link", { name: "Compare" })).toHaveAttribute(
      "href",
      "/compare?user1=torvalds",
    );
    const spotlightAvatar = within(spotlightRegion).getByAltText("Linus Torvalds's avatar");
    expect(spotlightAvatar.closest("a")).toHaveAttribute("href", "/user/torvalds");
    expect(spotlightAvatar.className).toContain("group-hover:scale-105");
  });

  test("Platform pulse renders compact 43k+ developer count, country count, peak score, and scoring model", () => {
    renderHome();

    const pulseRegion = screen.getByLabelText("Scored Developers");
    expect(pulseRegion).toBeInTheDocument();
    expect(within(pulseRegion).getByText("43k+")).toBeInTheDocument();
    expect(within(pulseRegion).getByText("84")).toBeInTheDocument();
    expect(within(pulseRegion).getByText(/195 tracked regions/)).toBeInTheDocument();
    expect(within(pulseRegion).getByText("88/100")).toBeInTheDocument();
    expect(within(pulseRegion).getByText(/1,240/)).toBeInTheDocument();
    expect(within(pulseRegion).getByText(/Platform average: 50/)).toBeInTheDocument();
    expect(within(pulseRegion).getByText("45 / 45 / 10")).toBeInTheDocument();
  });

  test("Top 10 Global Developers renders podium + ranked rows with /user and /compare links", () => {
    renderHome();

    const section = screen.getByRole("region", { name: "Top Open-Source Developers" });
    expect(
      within(section).getByRole("link", { name: "View worldwide leaderboard" }),
    ).toHaveAttribute("href", "/leaderboard/worldwide");

    // Podium #1-#3 + Ranked Ledger #4-#10 => 10 profile links & 10 compare links
    const profileLinks = within(section).getAllByRole("link", { name: /^Profile\b/i });
    const compareLinks = within(section).getAllByRole("link", { name: /^Compare\b/i });
    expect(profileLinks).toHaveLength(10);
    expect(compareLinks).toHaveLength(10);

    expect(profileLinks[0]).toHaveAttribute("href", "/user/torvalds");
    expect(compareLinks[0]).toHaveAttribute("href", "/compare?user1=torvalds");
    expect(profileLinks[3]).toHaveAttribute("href", "/user/dev4");
    expect(compareLinks[3]).toHaveAttribute("href", "/compare?user1=dev4");
    expect(profileLinks[9]).toHaveAttribute("href", "/user/dev10");

    // Avatars in podium (#1) and ledger (#4) link to /user/[username] with hover zoom
    const podiumAvatar = within(section).getByAltText("Linus Torvalds's avatar");
    expect(podiumAvatar.closest("a")).toHaveAttribute("href", "/user/torvalds");
    expect(podiumAvatar.className).toContain("group-hover:scale-105");

    const ledgerAvatar = within(section).getByAltText("Developer 4's avatar");
    expect(ledgerAvatar.closest("a")).toHaveAttribute("href", "/user/dev4");
    expect(ledgerAvatar.className).toContain("group-hover:scale-105");
  });

  test("Top 10 Countries metric switcher reorders countries accurately and slices top 10", async () => {
    const user = userEvent.setup();
    renderHome();

    const section = screen.getByRole("region", { name: "Top Countries by Open-Source Impact" });
    expect(within(section).getByRole("link", { name: "Browse all countries" })).toHaveAttribute(
      "href",
      "/leaderboard",
    );

    const getCountryTitlesOrder = () =>
      within(section)
        .getAllByRole("link")
        .filter((el) => el.getAttribute("href")?.startsWith("/leaderboard/"))
        .map((el) => el.getAttribute("href"));

    // Default: Total Impact -> US (900k), Germany (450k), Country 4 (440k)... capped at 10
    let hrefs = getCountryTitlesOrder();
    expect(hrefs).toHaveLength(10);
    expect(hrefs[0]).toBe("/leaderboard/united_states");
    expect(hrefs[1]).toBe("/leaderboard/germany");

    // Switch to Developers -> Germany (4,500) before US (3,000)
    await user.click(within(section).getByRole("tab", { name: "Developers" }));
    hrefs = getCountryTitlesOrder();
    expect(hrefs).toHaveLength(10);
    expect(hrefs[0]).toBe("/leaderboard/germany");
    expect(hrefs[1]).toBe("/leaderboard/united_states");

    // Switch to Average Score -> Switzerland (410) first
    await user.click(within(section).getByRole("tab", { name: "Average Score" }));
    hrefs = getCountryTitlesOrder();
    expect(hrefs).toHaveLength(10);
    expect(hrefs[0]).toBe("/leaderboard/switzerland");
    expect(hrefs[1]).toBe("/leaderboard/country_4");
  });

  test("Scoring Explorer archetypes and sliders compute normalized score and toggle community cap", async () => {
    const user = userEvent.setup();
    renderHome();

    const section = screen.getByRole("region", {
      name: "Explore how the DevImpact score responds",
    });

    // Default Core Maintainer (420 / 90 / 60): cap is 0.3 * 510 = 153 => cap inactive
    expect(
      within(section).getByText(
        "Community cap inactive: community signal is within the 30% fairness threshold.",
      ),
    ).toBeInTheDocument();

    // Click Community Builder archetype (40 / 60 / 180): cap = 0.3 * 100 = 30 => cap active, effective = 30
    await user.click(within(section).getByRole("button", { name: "Community Builder" }));
    expect(
      within(section).getByText(
        "Community cap active: raw community signal is capped at 30% of (repo + PR).",
      ),
    ).toBeInTheDocument();

    // Check computed final score for (40, 60, effective=30):
    // normRepo = 100 * 40 / 140 = 28.5714, normPr = 100 * 60 / 360 = 16.6667, normComm = 100 * 30 / 130 = 23.0769
    // final = round(28.5714*0.45 + 16.6667*0.45 + 23.0769*0.10) = round(12.857 + 7.5 + 2.308) = 23
    expect(within(section).getByTestId("explorer-final-score")).toHaveTextContent("23");
    expect(within(section).getByTestId("explorer-effective-community")).toHaveTextContent("30");

    // Raise PR slider to 600 -> cap = 0.3 * (40 + 600) = 192 >= 180 -> cap inactive again
    const prSlider = within(section).getByLabelText("Raw Pull Request Signal");
    fireEvent.change(prSlider, { target: { value: "600" } });
    expect(
      within(section).getByText(
        "Community cap inactive: community signal is within the 30% fairness threshold.",
      ),
    ).toBeInTheDocument();
    expect(within(section).getByTestId("explorer-effective-community")).toHaveTextContent("180");

    expect(within(section).getByRole("link", { name: "Read full methodology" })).toHaveAttribute(
      "href",
      "/scoring-methodology",
    );
  });

  test("renders graceful empty and fallback states when isFallback is true and lists are empty", () => {
    const fallbackData = createSampleData({
      pulse: {
        totalDevelopers: 0,
        activeCountries: 0,
        trackedCountries: 195,
        avgFinalScore: 0,
        peakFinalScore: 0,
        rawAvgFinalScore: 0,
        rawMaxFinalScore: 0,
      },
      topDevelopers: [],
      topCountries: [],
      isFallback: true,
    });

    renderHome(fallbackData);

    // Fallback banner + 45 / 45 / 10 badge
    expect(
      screen.getByText(
        "Live database offline — on-demand GitHub inspection and comparison remain available.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("45 / 45 / 10")).toBeInTheDocument();

    // Empty spotlight + empty developers + empty countries
    expect(screen.getByText("Spotlight data warming up")).toBeInTheDocument();
    const spotlightRegion = screen.getByLabelText("Global Spotlight");
    expect(within(spotlightRegion).getByRole("link", { name: "Compare" })).toHaveAttribute(
      "href",
      "/compare",
    );
    expect(within(spotlightRegion).getByRole("link", { name: "Leaderboard" })).toHaveAttribute(
      "href",
      "/leaderboard",
    );
    expect(screen.getByText("No ranked developers yet")).toBeInTheDocument();
    expect(screen.getByText("No country rankings available")).toBeInTheDocument();
  });

  test("HomeLegacyRedirectGuard redirects legacy home compare query params inside Suspense", async () => {
    routerMocks.searchParams = new URLSearchParams("username=torvalds&username=gaearon");
    renderHome();

    await waitFor(() => {
      expect(routerMocks.replace).toHaveBeenCalledWith(
        "/compare?username=torvalds&username=gaearon",
      );
    });
  });

  test("renders Arabic translations cleanly in RTL mode", () => {
    renderHome(createSampleData(), "ar");

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "قِس الأثر الحقيقي في المصدر المفتوح بعيدًا عن الأرقام السطحية",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "فحص مطور" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "مقارنة مطورين" })).toBeInTheDocument();
  });

  test("PlatformPulseStrip uses valid HTML <dl> structure and transitions respect reduced motion", () => {
    const { container } = renderHome();

    const dlElements = Array.from(container.querySelectorAll("dl"));
    expect(dlElements.length).toBeGreaterThanOrEqual(1);
    for (const dl of dlElements) {
      for (const group of Array.from(dl.children)) {
        if (group.tagName === "DIV") {
          for (const child of Array.from(group.children)) {
            expect(["DT", "DD"]).toContain(child.tagName);
          }
        } else {
          expect(["DT", "DD"]).toContain(group.tagName);
        }
      }
    }

    const transitioning = Array.from(
      container.querySelectorAll('[class*="transition-all"], [class*="transition-colors"]'),
    );
    expect(transitioning.length).toBeGreaterThan(0);
    for (const el of transitioning) {
      expect(el.className).toContain("motion-reduce:transition-none");
    }
  });

  test("does not fetch /api/home-stats when initial data has isFallback: false", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    renderHome(createSampleData({ isFallback: false }));

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("fetches /api/home-stats when initial data has isFallback: true and hydrates live data", async () => {
    const fallbackData = createSampleData({
      pulse: {
        totalDevelopers: 0,
        activeCountries: 0,
        trackedCountries: 195,
        avgFinalScore: 0,
        peakFinalScore: 0,
        rawAvgFinalScore: 0,
        rawMaxFinalScore: 0,
      },
      topDevelopers: [],
      topCountries: [],
      isFallback: true,
    });
    const liveData = createSampleData({ isFallback: false });

    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => liveData,
    });
    vi.stubGlobal("fetch", fetchSpy);

    renderHome(fallbackData);

    expect(
      screen.getByText(
        "Live database offline — on-demand GitHub inspection and comparison remain available.",
      ),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });
    expect(fetchSpy).toHaveBeenCalledWith("/api/home-stats", {
      signal: expect.any(AbortSignal),
    });

    await waitFor(() => {
      expect(screen.getAllByText("Linus Torvalds").length).toBeGreaterThan(0);
    });
    expect(
      screen.queryByText(
        "Live database offline — on-demand GitHub inspection and comparison remain available.",
      ),
    ).not.toBeInTheDocument();
  });

  test("keeps fallback state when /api/home-stats also returns isFallback: true", async () => {
    const fallbackData = createSampleData({
      topDevelopers: [],
      topCountries: [],
      isFallback: true,
    });

    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => fallbackData,
    });
    vi.stubGlobal("fetch", fetchSpy);

    renderHome(fallbackData);

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    expect(
      screen.getByText(
        "Live database offline — on-demand GitHub inspection and comparison remain available.",
      ),
    ).toBeInTheDocument();
  });

  test("aborts in-flight /api/home-stats fetch when unmounted", () => {
    const fallbackData = createSampleData({
      topDevelopers: [],
      topCountries: [],
      isFallback: true,
    });

    let capturedSignal: AbortSignal | undefined;
    const fetchSpy = vi.fn((_input: unknown, init?: { signal?: AbortSignal }) => {
      capturedSignal = init?.signal;
      return new Promise<Response>(() => {});
    });
    vi.stubGlobal("fetch", fetchSpy);

    const { unmount } = renderHome(fallbackData);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(capturedSignal).toBeDefined();
    expect(capturedSignal?.aborted).toBe(false);

    unmount();
    expect(capturedSignal?.aborted).toBe(true);
  });

  test("syncs observatoryData when data prop updates", () => {
    const initialData = createSampleData({ isFallback: false });
    const updatedData = createSampleData({
      pulse: {
        ...initialData.pulse,
        totalDevelopers: 99_999,
      },
      isFallback: false,
    });

    const { rerender } = renderHome(initialData);
    expect(screen.getByText("43k+")).toBeInTheDocument();

    rerender(
      <LanguageProvider initialLocale="en">
        <HomePageClient data={updatedData} />
      </LanguageProvider>,
    );

    expect(screen.getByText("99k+")).toBeInTheDocument();
  });

  test("formatCompactDeveloperCount formats counts across thresholds cleanly", () => {
    expect(formatCompactDeveloperCount(0, "en")).toBe("0");
    expect(formatCompactDeveloperCount(42, "en")).toBe("42");
    expect(formatCompactDeveloperCount(850, "en")).toBe("800+");
    expect(formatCompactDeveloperCount(1_450, "en")).toBe("1.4k+");
    expect(formatCompactDeveloperCount(12_500, "en")).toBe("12k+");
    expect(formatCompactDeveloperCount(43_520, "en")).toBe("43k+");
  });
});
