"use client";

import { useEffect, useState } from "react";
import { Menu, Scale, Trophy, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { Link } from "@/components/ui/link";
import { BrandLogo } from "./brand-logo";
import { LanguageSwitcher } from "@/components/providers/language-switcher";
import { ThemeToggle } from "@/components/providers/theme-toggle";
import { GithubLink } from "./github-link";
import { useTranslation } from "@/components/providers/language-provider";
import { cn } from "@/utils/cn";

const HEADER_NAV_ITEMS = [
  { href: "/compare", labelKey: "nav.compare", Icon: Scale },
  { href: "/leaderboard", labelKey: "nav.leaderboard", Icon: Trophy },
] as const;

function stripLocalePrefix(pathname: string | null): string {
  if (!pathname) return "/";
  return pathname.replace(/^\/(?:en|ar)(?=\/|$)/, "") || "/";
}

export function AppHeader() {
  const { t } = useTranslation();
  const pathname = usePathname();
  const normalizedPath = stripLocalePrefix(pathname);
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const mobileMenuOpen = openForPath === normalizedPath;

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenForPath(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container m-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:h-20 sm:gap-3 sm:px-4">
        <Link href="/" className="shrink-0" aria-label="DevImpact home">
          <BrandLogo size="sm" />
        </Link>

        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <nav aria-label="Primary navigation" className="hidden items-center gap-2 sm:flex">
            {HEADER_NAV_ITEMS.map(({ href, labelKey, Icon }) => {
              const isActive = normalizedPath === href || normalizedPath.startsWith(`${href}/`);

              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold text-foreground shadow-sm transition-all duration-200 motion-reduce:transition-none",
                    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-500/60",
                    isActive
                      ? "border-cyan-400/60 bg-cyan-500/20 ring-1 ring-cyan-400/30"
                      : "border-cyan-400/25 bg-cyan-500/10 hover:-translate-y-0.5 hover:border-cyan-400/40 hover:bg-cyan-500/15",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded-full text-cyan-700 dark:text-cyan-300",
                      isActive ? "bg-cyan-500/25 dark:text-cyan-200" : "bg-cyan-500/15",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span>{t(labelKey)}</span>
                </Link>
              );
            })}
          </nav>

          <LanguageSwitcher />
          <ThemeToggle />

          <div className="hidden sm:flex">
            <GithubLink variant="compact" />
          </div>

          <button
            type="button"
            onClick={() =>
              setOpenForPath((current) => (current === normalizedPath ? null : normalizedPath))
            }
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-menu"
            aria-label={mobileMenuOpen ? t("nav.closeMenu") : t("nav.menu")}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-background/70 text-foreground shadow-sm transition-colors hover:border-cyan-400/40 hover:bg-muted/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-500/60 motion-reduce:transition-none sm:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen ? (
        <nav
          id="mobile-nav-menu"
          aria-label="Mobile navigation"
          className="border-t border-border/70 bg-background/95 px-3 py-3 shadow-sm backdrop-blur sm:hidden"
        >
          <div className="flex flex-col gap-2">
            {HEADER_NAV_ITEMS.map(({ href, labelKey, Icon }) => {
              const isActive = normalizedPath === href || normalizedPath.startsWith(`${href}/`);

              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setOpenForPath(null)}
                  className={cn(
                    "flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-semibold text-foreground transition-colors motion-reduce:transition-none",
                    "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-500/60",
                    isActive
                      ? "border-cyan-400/60 bg-cyan-500/15 ring-1 ring-cyan-400/30"
                      : "border-border/70 bg-card/60 hover:border-cyan-400/40 hover:bg-cyan-500/10",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-lg text-cyan-700 dark:text-cyan-300",
                      isActive ? "bg-cyan-500/25 dark:text-cyan-200" : "bg-cyan-500/15",
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span>{t(labelKey)}</span>
                </Link>
              );
            })}

            <div className="pt-1">
              <GithubLink variant="prominent" />
            </div>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
