"use client";

import { ArrowLeft, Trophy } from "lucide-react";
import { useTranslation } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Link } from "@/components/ui/link";
import { BrandLogo } from "./brand-logo";

export function NotFoundCard() {
  const { t } = useTranslation();

  return (
    <Card className="border-2 border-border/80 text-center">
      <CardHeader className="pb-4">
        <BrandLogo size="lg" className="mx-auto" priority />
        <p className="mt-4 text-5xl font-bold tracking-tight text-primary" dir="ltr">
          404
        </p>
        <h1 className="mt-2 text-2xl font-semibold">{t("notfound.title")}</h1>
        <CardDescription className="mx-auto max-w-md text-base">
          {t("notfound.description")}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link href="/">
          <Button variant="primary" className="flex items-center gap-1.5">
            <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
            <span>{t("profile.backHome")}</span>
          </Button>
        </Link>
        <Link href="/leaderboard">
          <Button variant="secondary" className="flex items-center gap-1.5">
            <Trophy className="h-4 w-4" aria-hidden="true" />
            <span>{t("profile.backToLeaderboard")}</span>
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}
