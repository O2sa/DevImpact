import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  isSupportedLocale,
  parseAcceptLanguage,
  supportedLocales,
} from "@/lib/i18n/core";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Bypass APIs, metadata files, and static assets
  if (
    pathname.startsWith("/api") ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/favicon.ico" ||
    /\.[a-zA-Z0-9]+$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  // Check if pathname already starts with a supported locale (e.g. /en or /ar)
  const pathnameLocale = supportedLocales.find(
    (loc) => pathname === `/${loc}` || pathname.startsWith(`/${loc}/`),
  );

  // If already localized, pass through
  if (pathnameLocale) {
    return NextResponse.next();
  }

  // Determine target locale from cookie, then accept-language, then default
  const cookieLocale = request.cookies.get(LOCALE_COOKIE)?.value;
  const hasValidCookie = isSupportedLocale(cookieLocale);
  const locale = hasValidCookie
    ? cookieLocale
    : parseAcceptLanguage(request.headers.get("accept-language"), supportedLocales, DEFAULT_LOCALE);

  // Default Locale Unprefixed Strategy:
  // If target locale is non-default (e.g. Arabic), redirect to /ar/...
  if (locale !== DEFAULT_LOCALE) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;

    return NextResponse.redirect(redirectUrl, {
      status: 307,
      headers: {
        "Cache-Control": "private, no-cache, no-store, must-revalidate",
        "Cloudflare-CDN-Cache-Control": "private, no-store",
        "CDN-Cache-Control": "private, no-store",
      },
    });
  }

  // Default locale (English): transparent rewrite to /en/... so unprefixed URLs stay canonical
  const rewriteUrl = request.nextUrl.clone();
  rewriteUrl.pathname = `/${DEFAULT_LOCALE}${pathname === "/" ? "" : pathname}`;

  const response = NextResponse.rewrite(rewriteUrl);
  if (pathname === "/") {
    response.headers.set(
      "Cloudflare-CDN-Cache-Control",
      "public, max-age=604800, stale-while-revalidate=86400",
    );
    response.headers.set(
      "CDN-Cache-Control",
      "public, max-age=604800, stale-while-revalidate=86400",
    );
    response.headers.set(
      "Cache-Control",
      "public, max-age=300, s-maxage=604800, stale-while-revalidate=86400",
    );
  }
  return response;
}

// Run only on routes that produce HTML or read the cookie. Skip Next.js
// internals, the optimized image endpoint, public static assets, and API
// routes — they don't need a locale cookie and we want their responses
// to stay cacheable.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|api|favicon.ico|robots.txt|sitemap.xml|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|woff|woff2|ttf|otf|webmanifest)$).*)",
  ],
};
