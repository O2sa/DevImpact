import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";
import { LOCALE_COOKIE } from "@/lib/i18n/core";

describe("middleware transparent locale rewrite", () => {
  it("rewrites / to /[defaultLocale] with 7-day home cache headers and without setting cookie", () => {
    const req = new NextRequest("http://localhost:3000/");
    const res = middleware(req);

    expect(res.headers.get("x-middleware-rewrite")).toBe("http://localhost:3000/en");
    expect(res.cookies.get(LOCALE_COOKIE)).toBeUndefined();
    expect(res.headers.get("cloudflare-cdn-cache-control")).toBe(
      "public, max-age=604800, stale-while-revalidate=86400",
    );
    expect(res.headers.get("cdn-cache-control")).toBe(
      "public, max-age=604800, stale-while-revalidate=86400",
    );
    expect(res.headers.get("cache-control")).toBe(
      "public, max-age=300, s-maxage=604800, stale-while-revalidate=86400",
    );
  });

  it("redirects / to /ar with 307 and private no-store CDN cache headers when app-locale cookie is ar", () => {
    const req = new NextRequest("http://localhost:3000/", {
      headers: {
        cookie: `${LOCALE_COOKIE}=ar`,
      },
    });
    const res = middleware(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/ar");
    expect(res.headers.get("cache-control")).toContain("private");
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(res.headers.get("cloudflare-cdn-cache-control")).toBe("private, no-store");
    expect(res.headers.get("cdn-cache-control")).toBe("private, no-store");
  });

  it("redirects / to /ar with 307 and private no-store CDN cache headers when Accept-Language is ar", () => {
    const req = new NextRequest("http://localhost:3000/", {
      headers: {
        "accept-language": "ar-SA,ar;q=0.9,en;q=0.8",
      },
    });
    const res = middleware(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/ar");
    expect(res.headers.get("cache-control")).toContain("private");
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(res.headers.get("cloudflare-cdn-cache-control")).toBe("private, no-store");
    expect(res.headers.get("cdn-cache-control")).toBe("private, no-store");
    expect(res.cookies.get(LOCALE_COOKIE)).toBeUndefined();
  });

  it("redirects /leaderboard to /ar/leaderboard when app-locale cookie is ar", () => {
    const req = new NextRequest("http://localhost:3000/leaderboard", {
      headers: {
        cookie: `${LOCALE_COOKIE}=ar`,
      },
    });
    const res = middleware(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/ar/leaderboard");
    expect(res.headers.get("cache-control")).toContain("no-store");
  });

  it("redirects / based on Arabic Accept-Language when no cookie exists", () => {
    const req = new NextRequest("http://localhost:3000/scoring-methodology", {
      headers: {
        "accept-language": "ar-SA,ar;q=0.9,en;q=0.8",
      },
    });
    const res = middleware(req);

    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3000/ar/scoring-methodology");
    expect(res.cookies.get(LOCALE_COOKIE)).toBeUndefined();
  });

  it("rewrites / based on English Accept-Language when no cookie exists", () => {
    const req = new NextRequest("http://localhost:3000/scoring-methodology", {
      headers: {
        "accept-language": "en-US,en;q=0.9",
      },
    });
    const res = middleware(req);

    expect(res.headers.get("x-middleware-rewrite")).toBe(
      "http://localhost:3000/en/scoring-methodology",
    );
    expect(res.cookies.get(LOCALE_COOKIE)).toBeUndefined();
    expect(res.headers.get("cloudflare-cdn-cache-control")).toBeNull();
    expect(res.headers.get("cdn-cache-control")).toBeNull();
  });

  it("passes through without rewrite if path already starts with supported locale", () => {
    const req = new NextRequest("http://localhost:3000/ar/leaderboard");
    const res = middleware(req);

    expect(res.headers.get("x-middleware-rewrite")).toBeNull();
  });

  it("passes through without rewrite for manifest.webmanifest and metadata files", () => {
    const manifestReq = new NextRequest("http://localhost:3000/manifest.webmanifest");
    expect(middleware(manifestReq).headers.get("x-middleware-rewrite")).toBeNull();

    const robotsReq = new NextRequest("http://localhost:3000/robots.txt");
    expect(middleware(robotsReq).headers.get("x-middleware-rewrite")).toBeNull();

    const sitemapReq = new NextRequest("http://localhost:3000/sitemap.xml");
    expect(middleware(sitemapReq).headers.get("x-middleware-rewrite")).toBeNull();

    const faviconReq = new NextRequest("http://localhost:3000/favicon.ico");
    expect(middleware(faviconReq).headers.get("x-middleware-rewrite")).toBeNull();
  });
});
