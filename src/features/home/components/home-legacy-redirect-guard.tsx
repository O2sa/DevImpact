"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { resolveLegacyCompareRedirectUrl } from "../services/legacy-redirect";

/**
 * Client-side fallback guard that redirects legacy home comparison query links
 * (e.g. `/?username=a&username=b`) to `/compare` without server involvement.
 */
export function HomeLegacyRedirectGuard() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  useEffect(() => {
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    const targetUrl = resolveLegacyCompareRedirectUrl(pathname, search, hash);
    if (targetUrl) {
      router.replace(targetUrl);
    }
  }, [pathname, router, search]);

  return null;
}
