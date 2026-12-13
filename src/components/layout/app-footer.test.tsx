// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { ReactNode } from "react";
import { LanguageProvider } from "@/components/providers/language-provider";
import { AppFooter } from "./app-footer";
import { AppHeader } from "./app-header";

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: ReactNode;
    href: string;
    prefetch?: boolean;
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

let mockPathname = "/";

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

vi.mock("@/components/providers/language-switcher", () => ({
  LanguageSwitcher: () => <div data-testid="lang-switcher" />,
}));

vi.mock("@/components/providers/theme-toggle", () => ({
  ThemeToggle: () => <div data-testid="theme-toggle" />,
}));

describe("AppFooter methodology link", () => {
  afterEach(() => {
    mockPathname = "/";
    cleanup();
  });

  test("AppFooter links to /scoring-methodology and AppHeader does not", () => {
    render(
      <LanguageProvider initialLocale="en">
        <AppHeader />
        <AppFooter />
      </LanguageProvider>,
    );

    const links = screen.getAllByRole("link").map((el) => el.getAttribute("href"));

    expect(links).toContain("/about");
    expect(links.filter((href) => href === "/about")).toHaveLength(1);
    expect(screen.getByRole("link", { name: /about devimpact/i })).toHaveAttribute(
      "href",
      "/about",
    );

    expect(links).toContain("/scoring-methodology");
    expect(links.filter((href) => href === "/scoring-methodology")).toHaveLength(1);
    expect(screen.getByRole("link", { name: /scoring & data updates/i })).toHaveAttribute(
      "href",
      "/scoring-methodology",
    );
  });

  test("AppHeader links to /compare and /leaderboard, omits /scoring-methodology, and marks active route", () => {
    mockPathname = "/ar/compare";

    render(
      <LanguageProvider initialLocale="en">
        <AppHeader />
      </LanguageProvider>,
    );

    const hrefs = screen.getAllByRole("link").map((el) => el.getAttribute("href"));
    expect(hrefs).toContain("/compare");
    expect(hrefs).toContain("/leaderboard");
    expect(hrefs).not.toContain("/scoring-methodology");

    const compareLink = screen.getByRole("link", { name: /compare/i });
    const leaderboardLink = screen.getByRole("link", { name: /leaderboard/i });

    expect(compareLink).toHaveAttribute("href", "/compare");
    expect(compareLink).toHaveAttribute("aria-current", "page");
    expect(leaderboardLink).toHaveAttribute("href", "/leaderboard");
    expect(leaderboardLink).not.toHaveAttribute("aria-current");
  });

  test("AppFooter links to /compare, /leaderboard, /about, and /scoring-methodology", () => {
    render(
      <LanguageProvider initialLocale="en">
        <AppFooter />
      </LanguageProvider>,
    );

    const hrefs = screen.getAllByRole("link").map((el) => el.getAttribute("href"));
    expect(hrefs).toContain("/compare");
    expect(hrefs).toContain("/leaderboard");
    expect(hrefs).toContain("/about");
    expect(hrefs).toContain("/scoring-methodology");

    expect(screen.getByRole("link", { name: /compare/i })).toHaveAttribute("href", "/compare");
    expect(screen.getByRole("link", { name: /leaderboard/i })).toHaveAttribute(
      "href",
      "/leaderboard",
    );
    expect(screen.getByRole("link", { name: /about devimpact/i })).toHaveAttribute(
      "href",
      "/about",
    );
    expect(screen.getByRole("link", { name: /scoring & data updates/i })).toHaveAttribute(
      "href",
      "/scoring-methodology",
    );
  });

  test("AppHeader toggles mobile navigation drawer and closes on Escape", () => {
    mockPathname = "/leaderboard";

    render(
      <LanguageProvider initialLocale="en">
        <AppHeader />
      </LanguageProvider>,
    );

    const toggleButton = screen.getByRole("button", { name: /open navigation menu/i });
    expect(toggleButton).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("navigation", { name: /mobile navigation/i })).toBeNull();

    fireEvent.click(toggleButton);

    expect(toggleButton).toHaveAttribute("aria-expanded", "true");
    const mobileNav = screen.getByRole("navigation", { name: /mobile navigation/i });
    expect(mobileNav).toBeInTheDocument();

    const mobileLinks = Array.from(mobileNav.querySelectorAll("a")).map((el) =>
      el.getAttribute("href"),
    );
    expect(mobileLinks).toContain("/compare");
    expect(mobileLinks).toContain("/leaderboard");
    expect(mobileLinks).not.toContain("/scoring-methodology");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("navigation", { name: /mobile navigation/i })).toBeNull();
    expect(screen.getByRole("button", { name: /open navigation menu/i })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });
});
