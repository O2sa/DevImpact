// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { ReactNode } from "react";
import { LanguageProvider } from "@/components/providers/language-provider";
import AboutPage from "./page";
import { ABOUT_SECTION_IDS, AboutPageClient } from "./about-page-client";

vi.mock("next/navigation", () => ({
  usePathname: () => "/en/about",
}));

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

describe("AboutPage and AboutPageClient", () => {
  afterEach(cleanup);

  test("renders all 4 editorial topic sections with anchors and navigation links", () => {
    const { container } = render(
      <LanguageProvider initialLocale="en">
        <AboutPageClient />
      </LanguageProvider>,
    );

    for (const id of Object.values(ABOUT_SECTION_IDS)) {
      const section = container.querySelector(`#${id}`);
      expect(section).not.toBeNull();
    }

    expect(container.querySelector("blockquote")).not.toBeNull();
    expect(container.querySelector("ol")).not.toBeNull();
    expect(container.querySelector("dl")).not.toBeNull();

    expect(screen.getByRole("link", { name: /compare developers/i })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: /explore leaderboards/i })).toHaveAttribute(
      "href",
      "/leaderboard",
    );
    expect(screen.getByRole("link", { name: /scoring & data methodology/i })).toHaveAttribute(
      "href",
      "/scoring-methodology",
    );
  });

  test("copies section anchor URL when copy link button is clicked", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(
      <LanguageProvider initialLocale="en">
        <AboutPageClient />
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
        <AboutPageClient />
      </LanguageProvider>,
    );

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("DevImpact");
    expect(screen.getAllByRole("button", { name: /نسخ الرابط/i })).toHaveLength(
      Object.keys(ABOUT_SECTION_IDS).length,
    );
  });

  test("AboutPage outputs AboutPage and BreadcrumbList JSON-LD schemas", () => {
    const { container } = render(
      <LanguageProvider initialLocale="en">
        <AboutPage />
      </LanguageProvider>,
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
  });
});
