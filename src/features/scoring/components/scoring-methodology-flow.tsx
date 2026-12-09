"use client";

import { ArrowDown } from "lucide-react";
import { useTranslation } from "@/components/providers/language-provider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  METHODOLOGY_SECTION_IDS,
  getMethodologyConfig,
  type MethodologyConfig,
} from "../services/methodology-config";

export const SCORING_FLOW_STEP_KEYS = [
  "methodology.flow.step.collect",
  "methodology.flow.step.repo",
  "methodology.flow.step.pr",
  "methodology.flow.step.community",
  "methodology.flow.step.adjustments",
  "methodology.flow.step.final",
  "methodology.flow.step.normalize",
] as const;

type Props = {
  id?: string;
  config?: MethodologyConfig;
};

export function ScoringMethodologyFlow({
  id = METHODOLOGY_SECTION_IDS.flow,
  config = getMethodologyConfig(),
}: Props) {
  const { t } = useTranslation();

  return (
    <Card id={id} className="scroll-mt-28">
      <CardHeader>
        <CardTitle>{t("methodology.flow.title")}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {t("methodology.flow.summary", {
            repoPct: config.weights.repoPct,
            prPct: config.weights.prPct,
            contributionPct: config.weights.contributionPct,
          })}
        </p>
      </CardHeader>
      <CardContent>
        <div className="mx-auto w-full max-w-5xl rounded-xl border border-border bg-background/40 p-4 sm:p-6">
          <ol aria-label={t("methodology.flow.title")} className="flex flex-col items-center">
            {SCORING_FLOW_STEP_KEYS.map((key, index) => (
              <li key={key} className="flex w-full max-w-3xl flex-col items-center">
                <div className="w-full rounded-xl border border-border bg-card/95 px-4 py-3 text-center shadow-sm">
                  <p className="text-xs font-semibold text-primary">
                    {t("methodology.flow.stepLabel", { number: index + 1 })}
                  </p>
                  <p className="mt-1 text-sm font-medium leading-relaxed text-foreground">
                    {t(key)}
                  </p>
                </div>

                {index < SCORING_FLOW_STEP_KEYS.length - 1 ? (
                  <div
                    aria-hidden="true"
                    className="flex flex-col items-center py-1.5 text-muted-foreground/75"
                  >
                    <span className="h-3 w-0.5 bg-border" />
                    <ArrowDown className="-mt-1 h-4 w-4" />
                  </div>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      </CardContent>
    </Card>
  );
}
