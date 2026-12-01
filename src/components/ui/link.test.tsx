// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { Link } from "./link";

const mockNextLink = vi.fn(
  ({
    children,
    href,
    prefetch,
  }: {
    children: ReactNode;
    href: string;
    prefetch?: boolean | "auto" | null;
  }) => (
    <a href={href} data-prefetch={String(prefetch)}>
      {children}
    </a>
  ),
);

vi.mock("next/link", () => ({
  default: (props: { children: ReactNode; href: string; prefetch?: boolean | "auto" | null }) =>
    mockNextLink(props),
}));

describe("Link", () => {
  afterEach(cleanup);

  it("disables prefetching by default", () => {
    render(<Link href="/leaderboard">Leaderboard</Link>);

    const anchor = screen.getByRole("link", { name: "Leaderboard" });
    expect(anchor).toHaveAttribute("href", "/leaderboard");
    expect(anchor).toHaveAttribute("data-prefetch", "false");
  });

  it("allows explicit prefetch override when needed", () => {
    render(
      <Link href="/leaderboard" prefetch={true}>
        Leaderboard
      </Link>,
    );

    const anchor = screen.getByRole("link", { name: "Leaderboard" });
    expect(anchor).toHaveAttribute("data-prefetch", "true");
  });
});
