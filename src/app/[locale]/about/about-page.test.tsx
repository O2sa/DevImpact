// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { ReactNode } from "react";
import { LanguageProvider } from "@/components/providers/language-provider";
import AboutPage from "./page";
import { ABOUT_SECTION_IDS, AboutPageClient } from "./about-page-client";
import type { AboutContributor } from "./contributors";

vi.mock("next/navigation", () => ({
  usePathname: () => "/en/about",
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("./contributors", () => ({
  getBuildTimeContributors: vi.fn().mockResolvedValue([
    {
      login: "O2sa",
      avatarUrl: "https://avatars.githubusercontent.com/u/99215291?v=4",
      contributions: 168,
    },
    {
      login: "maulik",
      avatarUrl: "https://avatars.githubusercontent.com/u/2?v=4",
      contributions: 5,
    },
  ]),
}));

const sampleContributors: AboutContributor[] = [
  {
    login: "O2sa",
    avatarUrl: "https://avatars.githubusercontent.com/u/99215291?v=4",
    contributions: 168,
  },
  {
    login: "maulik",
    avatarUrl: "https://avatars.githubusercontent.com/u/2?v=4",
    contributions: 5,
  },
];

describe("AboutPage and AboutPageClient", () => {
  afterEach(cleanup);

  test("renders all editorial topic sections with anchors, contributors, and navigation links", () => {
    const { container } = render(
      <LanguageProvider initialLocale="en">
        <AboutPageClient contributors={sampleContributors} />
      </LanguageProvider>,
    );

    for (const id of Object.values(ABOUT_SECTION_IDS)) {
      const section = container.querySelector(`#${id}`);
      expect(section).not.toBeNull();
    }

    expect(container.querySelector("blockquote")).not.toBeNull();
    expect(container.querySelector("ol")).not.toBeNull();
    expect(container.querySelector("dl")).not.toBeNull();

    expect(screen.getByRole("link", { name: /@O2sa/i })).toHaveAttribute("href", "/user/O2sa");
    expect(screen.getByRole("link", { name: /@maulik/i })).toHaveAttribute("href", "/user/maulik");
    expect(screen.getByText(/168 commits/i)).toBeInTheDocument();

    expect(screen.getByRole("link", { name: /compare developers/i })).toHaveAttribute(
      "href",
      "/compare",
    );
    expect(screen.getByRole("link", { name: /explore leaderboards/i })).toHaveAttribute(
      "href",
      "/leaderboard",
    );
    expect(screen.getByRole("link", { name: /scoring & data methodology/i })).toHaveAttribute(
      "href",
      "/scoring-methodology",
    );
  });

  test("renders gracefully when contributors list is empty", () => {
    const { container } = render(
      <LanguageProvider initialLocale="en">
        <AboutPageClient contributors={[]} />
      </LanguageProvider>,
    );

    expect(container.querySelector(`#${ABOUT_SECTION_IDS.contributors}`)).not.toBeNull();
    expect(screen.getByRole("link", { name: /view all on github/i })).toHaveAttribute(
      "href",
      "https://github.com/O2sa/DevImpact/graphs/contributors",
    );
    expect(screen.queryByRole("link", { name: /@O2sa/i })).toBeNull();
  });

  test("copies section anchor URL when copy link button is clicked", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(
      <LanguageProvider initialLocale="en">
        <AboutPageClient contributors={sampleContributors} />
      </LanguageProvider>,
    );

    const copyButtons = screen.getAllByRole("button", { name: /copy link/i });
    expect(copyButtons).toHaveLength(Object.keys(ABOUT_SECTION_IDS).length);

    fireEvent.click(copyButtons[1]);
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toMatch(new RegExp(`/en/about#${ABOUT_SECTION_IDS.goals}$`));

    await waitFor(() => {
      expect(screen.getByText("Copied!")).toBeInTheDocument();
    });
  });

  test("renders Arabic translations cleanly", () => {
    render(
      <LanguageProvider initialLocale="ar">
        <AboutPageClient contributors={sampleContributors} />
      </LanguageProvider>,
    );

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("DevImpact");
    expect(screen.getAllByRole("button", { name: /نسخ الرابط/i })).toHaveLength(
      Object.keys(ABOUT_SECTION_IDS).length,
    );
    expect(screen.getByText(/168 مساهمة/)).toBeInTheDocument();
  });

  test("AboutPage outputs AboutPage and BreadcrumbList JSON-LD schemas and renders fetched contributors", async () => {
    const pageElement = await AboutPage();
    const { container } = render(
      <LanguageProvider initialLocale="en">{pageElement}</LanguageProvider>,
    );

    const scripts = Array.from(container.querySelectorAll('script[type="application/ld+json"]'));
    expect(scripts.length).toBeGreaterThanOrEqual(1);

    const parsed = scripts.flatMap((script) => {
      const data = JSON.parse(script.textContent ?? "null");
      return Array.isArray(data) ? data : [data];
    });

    const types = parsed.map((item) => item?.["@type"]);
    expect(types).toContain("AboutPage");
    expect(types).toContain("BreadcrumbList");
    expect(screen.getByRole("link", { name: /@O2sa/i })).toHaveAttribute("href", "/user/O2sa");
  });
});
