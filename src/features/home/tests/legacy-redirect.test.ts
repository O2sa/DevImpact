// @vitest-environment jsdom

import { createElement } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { HomeLegacyRedirectGuard } from "../components/home-legacy-redirect-guard";
import {
  LEGACY_COMPARE_QUERY_KEYS,
  buildLegacyCompareRedirectScript,
  resolveLegacyCompareRedirectUrl,
} from "../services/legacy-redirect";

const replaceMock = vi.fn();
let mockPathname = "/";
let mockSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({
    replace: replaceMock,
  }),
  useSearchParams: () => mockSearchParams,
}));

describe("LEGACY_COMPARE_QUERY_KEYS", () => {
  test("contains the expected legacy comparison parameter keys", () => {
    expect(LEGACY_COMPARE_QUERY_KEYS).toEqual([
      "username",
      "username1",
      "username2",
      "user1",
      "user2",
      "selectedLanguage",
    ]);
  });
});

describe("resolveLegacyCompareRedirectUrl", () => {
  test("returns null when no non-empty legacy params exist", () => {
    expect(resolveLegacyCompareRedirectUrl("/", "")).toBeNull();
    expect(resolveLegacyCompareRedirectUrl("/en", "?utm_source=github")).toBeNull();
    expect(resolveLegacyCompareRedirectUrl("/ar", "?username=")).toBeNull();
    expect(resolveLegacyCompareRedirectUrl("/", "?username=%20%20&user1=")).toBeNull();
    expect(
      resolveLegacyCompareRedirectUrl("/compare", "?username=torvalds&username=gaearon"),
    ).toBeNull();
    expect(resolveLegacyCompareRedirectUrl("/en/compare", "?user1=torvalds")).toBeNull();
  });

  test("redirects unprefixed root comparison links to /compare", () => {
    expect(resolveLegacyCompareRedirectUrl("/", "?username=torvalds&username=gaearon")).toBe(
      "/compare?username=torvalds&username=gaearon",
    );
    expect(resolveLegacyCompareRedirectUrl("/", "?user1=torvalds")).toBe("/compare?user1=torvalds");
    expect(resolveLegacyCompareRedirectUrl("/", "?username1=a&username2=b", "#top")).toBe(
      "/compare?username1=a&username2=b#top",
    );
    expect(
      resolveLegacyCompareRedirectUrl("/", "username=torvalds&selectedLanguage=TypeScript"),
    ).toBe("/compare?username=torvalds&selectedLanguage=TypeScript");
  });

  test("preserves explicit /ar or /en locale prefixes", () => {
    expect(resolveLegacyCompareRedirectUrl("/ar", "?username=torvalds&username=gaearon")).toBe(
      "/ar/compare?username=torvalds&username=gaearon",
    );
    expect(resolveLegacyCompareRedirectUrl("/en", "?user1=a&user2=b", "#results")).toBe(
      "/en/compare?user1=a&user2=b#results",
    );
    expect(resolveLegacyCompareRedirectUrl("/ar/", "?username2=gaearon")).toBe(
      "/ar/compare?username2=gaearon",
    );
  });
});

describe("buildLegacyCompareRedirectScript", () => {
  test("returns valid JS checking URLSearchParams, /compare, and window.location.replace", () => {
    const script = buildLegacyCompareRedirectScript();

    expect(script).toContain("URLSearchParams");
    expect(script).toContain("/compare");
    expect(script).toContain("window.location.replace");
    for (const key of LEGACY_COMPARE_QUERY_KEYS) {
      expect(script).toContain(key);
    }

    // Must parse as valid JavaScript
    expect(() => new Function(script)).not.toThrow();
  });

  test("executes redirect logic accurately against mocked window.location", () => {
    const script = buildLegacyCompareRedirectScript();
    const runScript = (pathname: string, search: string, hash = "") => {
      const replace = vi.fn();
      const mockWindow = {
        location: {
          pathname,
          search,
          hash,
          replace,
        },
      };
      const executor = new Function("window", script);
      executor(mockWindow);
      return replace;
    };

    expect(runScript("/", "?username=torvalds&username=gaearon")).toHaveBeenCalledWith(
      "/compare?username=torvalds&username=gaearon",
    );
    expect(runScript("/ar", "?user1=torvalds", "#top")).toHaveBeenCalledWith(
      "/ar/compare?user1=torvalds#top",
    );
    expect(runScript("/en", "?utm_source=github")).not.toHaveBeenCalled();
    expect(runScript("/ar", "?username=")).not.toHaveBeenCalled();
    expect(runScript("/compare", "?username=torvalds")).not.toHaveBeenCalled();
  });
});

describe("HomeLegacyRedirectGuard", () => {
  beforeEach(() => {
    replaceMock.mockReset();
    mockPathname = "/";
    mockSearchParams = new URLSearchParams();
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    cleanup();
  });

  test("does not redirect when no non-empty legacy params exist", () => {
    mockPathname = "/en";
    mockSearchParams = new URLSearchParams("utm_source=github");

    render(createElement(HomeLegacyRedirectGuard));

    expect(replaceMock).not.toHaveBeenCalled();
  });

  test("redirects legacy comparison query parameters via router.replace", () => {
    mockPathname = "/ar";
    mockSearchParams = new URLSearchParams("username=torvalds&username=gaearon");
    window.history.replaceState(null, "", "/ar?username=torvalds&username=gaearon#top");

    render(createElement(HomeLegacyRedirectGuard));

    expect(replaceMock).toHaveBeenCalledWith("/ar/compare?username=torvalds&username=gaearon#top");
  });
});
