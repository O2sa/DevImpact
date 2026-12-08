import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import en from "@/locales/en.json";
import ar from "@/locales/ar.json";
import { SCORING_FLOW_STEP_KEYS } from "../components/scoring-methodology-flow";

const REQUIRED_METHODLOGY_KEYS = [
  "methodology.back",
  "methodology.title",
  "methodology.intro",
  "methodology.cta.description",
  "methodology.cta.button",
  "methodology.flow.title",
  "methodology.flow.stepLabel",
  "methodology.sections.components.title",
  "methodology.sections.weights.title",
  "methodology.sections.diminishing.title",
  "methodology.sections.adjustments.title",
  "methodology.sections.normalization.title",
  "methodology.sections.signals.title",
] as const;

const REQUIRED_EXTENDED_KEYS = [
  "footer.methodology",
  "methodology.anchor.copy",
  "methodology.anchor.copied",
  "methodology.nav.flow",
  "methodology.nav.calculation",
  "methodology.nav.penalties",
  "methodology.nav.dataUpdates",
  "methodology.nav.limits",
  "methodology.flow.summary",
  "methodology.sections.weights.formulaDynamic",
  "methodology.sections.weights.repoWeightDynamic",
  "methodology.sections.weights.prWeightDynamic",
  "methodology.sections.weights.contributionWeightDynamic",
  "methodology.sections.diminishing.repoDynamic",
  "methodology.sections.adjustments.forkDynamic",
  "methodology.sections.adjustments.activityDynamic",
  "methodology.sections.adjustments.sizeDynamic",
  "methodology.sections.adjustments.zeroCommentDynamic",
  "methodology.sections.adjustments.contributionCapDynamic",
  "methodology.sections.normalization.constantsDynamic",
  "methodology.sections.dataUpdates.title",
  "methodology.sections.dataUpdates.description",
  "methodology.sections.dataUpdates.onDemand",
  "methodology.sections.dataUpdates.cacheActive",
  "methodology.sections.dataUpdates.cacheDisabled",
  "methodology.sections.dataUpdates.leaderboardSchedule",
  "methodology.sections.dataUpdates.leaderboardWindow",
  "methodology.sections.limits.title",
  "methodology.sections.limits.description",
  "methodology.sections.limits.repos",
  "methodology.sections.limits.prs",
  "methodology.sections.limits.community",
  "methodology.sections.limits.leaderboardDisplay",
] as const;

function expectLocaleKeys(locale: Record<string, string>) {
  for (const key of REQUIRED_METHODLOGY_KEYS) {
    expect(locale[key]).toBeTypeOf("string");
    expect(locale[key]?.trim().length).toBeGreaterThan(0);
  }

  for (const key of REQUIRED_EXTENDED_KEYS) {
    expect(locale[key]).toBeTypeOf("string");
    expect(locale[key]?.trim().length).toBeGreaterThan(0);
  }

  for (const key of SCORING_FLOW_STEP_KEYS) {
    expect(locale[key]).toBeTypeOf("string");
    expect(locale[key]?.trim().length).toBeGreaterThan(0);
  }
}

describe("scoring methodology localization", () => {
  test("flow map has expected steps", () => {
    expect(SCORING_FLOW_STEP_KEYS).toHaveLength(7);
    expect(SCORING_FLOW_STEP_KEYS[0]).toBe("methodology.flow.step.collect");
    expect(SCORING_FLOW_STEP_KEYS[6]).toBe("methodology.flow.step.normalize");
  });

  test("english localization includes methodology keys", () => {
    expectLocaleKeys(en as Record<string, string>);
  });

  test("arabic localization includes methodology keys", () => {
    expectLocaleKeys(ar as Record<string, string>);
  });

  test("result dashboard links to methodology page", () => {
    const dashboardPath = resolve(
      process.cwd(),
      "src",
      "features",
      "comparison",
      "components",
      "result-dashboard.tsx",
    );
    const source = readFileSync(dashboardPath, "utf8");
    expect(source.includes("/scoring-methodology")).toBe(true);
  });

  test("methodology route file exists", () => {
    const routePath = resolve(
      process.cwd(),
      "src",
      "app",
      "[locale]",
      "scoring-methodology",
      "page.tsx",
    );
    const source = readFileSync(routePath, "utf8");
    expect(source.includes("ScoringMethodologyPage")).toBe(true);
  });
});
