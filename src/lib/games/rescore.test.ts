import { describe, expect, it } from "vitest";
import { scoringFormChanged } from "@/lib/games/scoring-changed";
import type { GameFormValues } from "@/lib/games/game-form-schema";
import { formatWeightBadge } from "@/lib/leaderboard/average";
import { scoreWithConfig } from "@/lib/scoring/engine";
import { buildScoringConfigFromKind } from "@/lib/games/scoring-kind";

const base: GameFormValues = {
  name: "Points",
  description: "",
  url: "",
  scoringKind: "points_max",
  weight: 1,
  curveExponent: 1,
  minRaw: 0,
  maxRaw: 100,
  parserMode: "none",
  sitePatterns: "",
};

describe("scoringFormChanged", () => {
  it("is false when only weight changes", () => {
    expect(
      scoringFormChanged({ ...base, weight: 2 }, base),
    ).toBe(false);
  });

  it("is true when curve changes", () => {
    expect(
      scoringFormChanged({ ...base, curveExponent: 2 }, base),
    ).toBe(true);
  });
});

describe("formatWeightBadge", () => {
  it("formats live weights for the leaderboard", () => {
    expect(formatWeightBadge(1)).toBe("x1");
    expect(formatWeightBadge(1.5)).toBe("x1.5");
    expect(formatWeightBadge(2.25)).toBe("x2.25");
  });
});

describe("re-score math", () => {
  it("recomputes normalized scores from raw under a new curve without changing raw", () => {
    const v1 = buildScoringConfigFromKind({
      scoringKind: "points_max",
      formulaVersion: 1,
      minRaw: 0,
      maxRaw: 100,
      curveExponent: 1,
    });
    const v2 = buildScoringConfigFromKind({
      scoringKind: "points_max",
      formulaVersion: 2,
      minRaw: 0,
      maxRaw: 100,
      curveExponent: 2,
    });
    const raw = 50;
    const before = scoreWithConfig(raw, v1);
    const after = scoreWithConfig(raw, v2);
    expect(before.rawScore).toBe(raw);
    expect(after.rawScore).toBe(raw);
    expect(before.normalizedScore).toBe(50);
    expect(after.normalizedScore).toBe(25);
  });
});
