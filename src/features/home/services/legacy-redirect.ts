import { supportedLocales } from "@/lib/i18n/core";

export const LEGACY_COMPARE_QUERY_KEYS = [
  "username",
  "username1",
  "username2",
  "user1",
  "user2",
  "selectedLanguage",
] as const;

function resolveComparePathname(pathname: string): string | null {
  if (pathname === "/") {
    return "/compare";
  }

  for (const locale of supportedLocales) {
    if (pathname === `/${locale}` || pathname === `/${locale}/`) {
      return `/${locale}/compare`;
    }
  }

  return null;
}

function normalizeHash(hash?: string): string {
  if (!hash) {
    return "";
  }
  return hash.startsWith("#") ? hash : `#${hash}`;
}

/**
 * Resolves a legacy home-page comparison query URL to its `/compare` target,
 * preserving explicit locale prefixes and URL hash, or returns `null` if no
 * non-empty legacy comparison parameters are present on a home route.
 */
export function resolveLegacyCompareRedirectUrl(
  pathname: string,
  search: string,
  hash = "",
): string | null {
  const targetPathname = resolveComparePathname(pathname);
  if (!targetPathname) {
    return null;
  }

  const params = new URLSearchParams(search);
  const hasLegacyParam = LEGACY_COMPARE_QUERY_KEYS.some((key) =>
    params.getAll(key).some((value) => value.trim().length > 0),
  );
  if (!hasLegacyParam) {
    return null;
  }

  const query = params.toString();
  if (!query) {
    return null;
  }

  return `${targetPathname}?${query}${normalizeHash(hash)}`;
}

/**
 * Builds an inline before-paint script that redirects legacy home comparison
 * query URLs to `/compare` purely client-side without hitting the origin server.
 */
export function buildLegacyCompareRedirectScript(): string {
  const keysJson = JSON.stringify(LEGACY_COMPARE_QUERY_KEYS);
  const localesJson = JSON.stringify(supportedLocales);

  return `(() => {
  try {
    const search = window.location.search;
    if (!search) return;

    const pathname = window.location.pathname;
    const locales = ${localesJson};
    let targetPath = null;
    if (pathname === "/") {
      targetPath = "/compare";
    } else {
      for (let i = 0; i < locales.length; i += 1) {
        const locale = locales[i];
        if (pathname === "/" + locale || pathname === "/" + locale + "/") {
          targetPath = "/" + locale + "/compare";
          break;
        }
      }
    }
    if (!targetPath) return;

    const params = new URLSearchParams(search);
    const legacyKeys = ${keysJson};
    const hasLegacyParam = legacyKeys.some((key) =>
      params.getAll(key).some((value) => value.trim().length > 0)
    );
    if (!hasLegacyParam) return;

    const query = params.toString();
    if (!query) return;

    window.location.replace(targetPath + "?" + query + (window.location.hash || ""));
  } catch {}
})();`;
}
