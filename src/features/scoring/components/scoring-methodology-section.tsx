"use client";

import { Check, Link2 } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslation } from "@/components/providers/language-provider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useClipboardCopy } from "@/hooks";

type Props = {
  id?: string;
  title: string;
  description?: string;
  points: string[];
};

export function ScoringMethodologySection({ id, title, description, points }: Props) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const { copied, copy } = useClipboardCopy();

  const handleCopyAnchor = () => {
    if (!id) return;
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}${pathname}#${id}`;
    void copy(url);
  };

  return (
    <Card id={id} className={id ? "scroll-mt-28" : undefined}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <CardTitle className="leading-snug">
          {id ? (
            <a href={`#${id}`} className="transition-colors hover:text-primary">
              {title}
            </a>
          ) : (
            title
          )}
        </CardTitle>

        {id ? (
          <button
            type="button"
            onClick={handleCopyAnchor}
            aria-label={`${t("methodology.anchor.copy")}: ${title}`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                <span>{t("methodology.anchor.copied")}</span>
              </>
            ) : (
              <>
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("methodology.anchor.copy")}</span>
              </>
            )}
          </button>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-3">
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        <ul className="space-y-2 text-sm text-muted-foreground">
          {points.map((point, index) => (
            <li key={`${title}-${index}`} className="rounded-md border border-border/70 p-2">
              {point}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
