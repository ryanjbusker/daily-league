import { describe, expect, it } from "vitest";
import {
  buildScoringConfigFromKind,
} from "@/lib/games/scoring-kind";
import type { ScoringConfig } from "@/lib/scoring/types";

function scoringPayload(config: ScoringConfig) {
  return {
    formulaType: config.formulaType,
    direction: config.direction,
    minRaw: config.minRaw,
    maxRaw: config.maxRaw,
    params: config.params ?? {},
  };
}

describe("scoring config versioning", () => {
  it("treats a formula change as a new version payload", () => {
    const v1 = buildScoringConfigFromKind({
      scoringKind: "points_max",
      formulaVersion: 1,
      minRaw: 0,
      maxRaw: 700,
      curveExponent: 1,
    });
    const v2 = buildScoringConfigFromKind({
      scoringKind: "points_max",
      formulaVersion: 2,
      minRaw: 0,
      maxRaw: 650,
      curveExponent: 1,
    });
    expect(scoringPayload(v1)).not.toEqual(scoringPayload(v2));
    expect(v2.formulaVersion).toBe(v1.formulaVersion + 1);
  });

  it("keeps metadata-only edits from forcing a new formula when payload matches", () => {
    const current = buildScoringConfigFromKind({
      scoringKind: "percent",
      formulaVersion: 1,
      minRaw: 0,
      maxRaw: 100,
      curveExponent: 1.2,
    });
    const same = buildScoringConfigFromKind({
      scoringKind: "percent",
      formulaVersion: current.formulaVersion,
      minRaw: 0,
      maxRaw: 100,
      curveExponent: 1.2,
    });
    expect(scoringPayload(same)).toEqual(scoringPayload(current));
  });
});
