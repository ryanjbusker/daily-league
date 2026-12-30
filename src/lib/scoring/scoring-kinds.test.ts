import { describe, expect, it } from "vitest";
import { gameFormToScoringConfig, gameFormSchema } from "@/lib/games/game-form-schema";
import { applyCurve, scoreWithConfig } from "@/lib/scoring/engine";
import { previewNormalizedScores } from "@/lib/scoring/preview";
import { formatSecondsAsTime, parseTimeToSeconds } from "@/lib/scoring/time";
import { validateRawAgainstConfig } from "@/lib/scoring/validate-raw";
import { ScoringError, type ScoringConfig } from "@/lib/scoring/types";

function expectClamped(score: number): void {
  expect(score).toBeGreaterThanOrEqual(0);
  expect(score).toBeLessThanOrEqual(100);
}

describe("scoring kinds via form → engine", () => {
  it("maps points_max higher-is-better with bounds and clamping", () => {
    const { config } = gameFormToScoringConfig(
      gameFormSchema.parse({
        name: "Krillion-like",
        description: "",
        url: "",
        scoringKind: "points_max",
        weight: 1,
        curveExponent: 1,
        minRaw: 0,
        maxRaw: 700,
      }),
      1,
    );
    expect(scoreWithConfig(0, config).normalizedScore).toBe(0);
    expect(scoreWithConfig(700, config).normalizedScore).toBe(100);
    expect(scoreWithConfig(440, config).normalizedScore).toBe(62.86);
    expect(scoreWithConfig(900, config).normalizedScore).toBe(100);
    validateRawAgainstConfig(440, config);
    expect(() => validateRawAgainstConfig(701, config)).toThrow(ScoringError);
  });

  it("maps lower_is_better with best/worst caps", () => {
    const { config } = gameFormToScoringConfig(
      gameFormSchema.parse({
        name: "Guesses",
        description: "",
        url: "",
        scoringKind: "lower_is_better",
        weight: 1,
        curveExponent: 1,
        minRaw: 0,
        maxRaw: 10,
      }),
      1,
    );
    expect(scoreWithConfig(0, config).normalizedScore).toBe(100);
    expect(scoreWithConfig(10, config).normalizedScore).toBe(0);
    expect(scoreWithConfig(2.5, config).normalizedScore).toBe(75);
  });

  it("maps log_multiplier like Fermi", () => {
    const { config } = gameFormToScoringConfig(
      gameFormSchema.parse({
        name: "Fermi-like",
        description: "",
        url: "",
        scoringKind: "log_multiplier",
        weight: 1,
        curveExponent: 1,
        perfect: 1,
        worst: 1000,
      }),
      1,
    );
    expect(scoreWithConfig(1, config).normalizedScore).toBe(100);
    expect(scoreWithConfig(10, config).normalizedScore).toBe(66.67);
    expect(scoreWithConfig(1000, config).normalizedScore).toBe(0);
  });

  it("maps time with mm:ss inputs stored as seconds", () => {
    expect(parseTimeToSeconds("1:30")).toBe(90);
    expect(formatSecondsAsTime(90)).toBe("1:30");
    const { config, inputKind } = gameFormToScoringConfig(
      gameFormSchema.parse({
        name: "Speed run",
        description: "",
        url: "",
        scoringKind: "time",
        weight: 1,
        curveExponent: 1,
        bestTime: "0:30",
        worstTime: "5:00",
      }),
      1,
    );
    expect(inputKind).toBe("time");
    expect(config.minRaw).toBe(30);
    expect(config.maxRaw).toBe(300);
    expect(scoreWithConfig(30, config).normalizedScore).toBe(100);
    expect(scoreWithConfig(300, config).normalizedScore).toBe(0);
    expect(scoreWithConfig(165, config).normalizedScore).toBe(50);
  });

  it("maps percent 0–100", () => {
    const { config, inputKind } = gameFormToScoringConfig(
      gameFormSchema.parse({
        name: "Accuracy",
        description: "",
        url: "",
        scoringKind: "percent",
        weight: 1,
        curveExponent: 1,
      }),
      1,
    );
    expect(inputKind).toBe("percent");
    expect(scoreWithConfig(0, config).normalizedScore).toBe(0);
    expect(scoreWithConfig(100, config).normalizedScore).toBe(100);
    expect(scoreWithConfig(92, config).normalizedScore).toBe(92);
  });

  it("applies curveExponent to reward the top end more", () => {
    expect(applyCurve(0.5, 1)).toBe(0.5);
    expect(applyCurve(0.5, 2)).toBe(0.25);
    const linear: ScoringConfig = {
      formulaVersion: 1,
      formulaType: "linear",
      direction: "higher_is_better",
      minRaw: 0,
      maxRaw: 100,
      params: { curveExponent: 1, scoringKind: "points_max" },
    };
    const curved: ScoringConfig = {
      ...linear,
      params: { curveExponent: 2, scoringKind: "points_max" },
    };
    const midLinear = scoreWithConfig(50, linear).normalizedScore;
    const midCurved = scoreWithConfig(50, curved).normalizedScore;
    expect(midLinear).toBe(50);
    expect(midCurved).toBe(25);
    expectClamped(midCurved);
    for (const point of previewNormalizedScores(curved, 5)) {
      expectClamped(point.normalized);
    }
  });
});

describe("versioning shape", () => {
  it("bumps formulaVersion when building a new config from the form", () => {
    const values = gameFormSchema.parse({
      name: "Game",
      description: "",
      url: "",
      scoringKind: "points_max",
      weight: 1,
      curveExponent: 1,
      minRaw: 0,
      maxRaw: 100,
    });
    expect(gameFormToScoringConfig(values, 3).config.formulaVersion).toBe(3);
  });
});
