// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { ReactNode } from "react";
import { LanguageProvider } from "@/components/providers/language-provider";
import { AppFooter } from "./app-footer";
import { AppHeader } from "./app-header";

vi.mock("next/link", () => ({
  default: ({ children, href }: { children: ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@/components/providers/language-switcher", () => ({
  LanguageSwitcher: () => <div data-testid="lang-switcher" />,
}));

vi.mock("@/components/providers/theme-toggle", () => ({
  ThemeToggle: () => <div data-testid="theme-toggle" />,
}));

describe("AppFooter methodology link", () => {
  afterEach(cleanup);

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
});
