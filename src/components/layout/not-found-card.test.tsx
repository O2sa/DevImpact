// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, test } from "vitest";
import { LanguageProvider } from "@/components/providers/language-provider";
import arMessages from "@/locales/ar.json";
import enMessages from "@/locales/en.json";
import { NotFoundCard } from "./not-found-card";

describe("NotFoundCard", () => {
  afterEach(cleanup);

  test.each([
    ["en", enMessages],
    ["ar", arMessages],
  ] as const)("shows the 404 message and recovery links in %s", (locale, messages) => {
    render(
      <LanguageProvider initialLocale={locale}>
        <NotFoundCard />
      </LanguageProvider>,
    );

    expect(screen.getByText("404")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(messages["notfound.title"]);
    expect(screen.getByText(messages["notfound.description"])).toBeInTheDocument();
    expect(screen.getByRole("link", { name: messages["profile.backHome"] })).toHaveAttribute(
      "href",
      "/",
    );
    expect(
      screen.getByRole("link", { name: messages["profile.backToLeaderboard"] }),
    ).toHaveAttribute("href", "/leaderboard");
  });
});
