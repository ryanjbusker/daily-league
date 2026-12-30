import { describe, expect, it } from "vitest";
import { scoreWithConfig } from "./engine";
import { closenessExampleScoring } from "./games/closeness";
import {
  getGameScoring,
  scoreConfiguredGame,
  scoreGame,
} from "./registry";
import { ScoringError, type ScoringConfig } from "./types";

function expectBounds(score: number): void {
  expect(score).toBeGreaterThanOrEqual(0);
  expect(score).toBeLessThanOrEqual(100);
}

describe("linear scoring", () => {
  const higher: ScoringConfig = {
    formulaVersion: 1,
    formulaType: "linear",
    direction: "higher_is_better",
    minRaw: 0,
    maxRaw: 700,
  };

  it("maps the brief's Krillion example", () => {
    expect(scoreGame("krillion", 440).normalizedScore).toBe(62.86);
  });

  it("maps the ends of a higher-is-better range to 0 and 100", () => {
    expect(scoreWithConfig(0, higher).normalizedScore).toBe(0);
    expect(scoreWithConfig(700, higher).normalizedScore).toBe(100);
  });

  it("maps a lower-is-better linear range", () => {
    const lower: ScoringConfig = {
      ...higher,
      direction: "lower_is_better",
      maxRaw: 10,
    };
    expect(scoreWithConfig(0, lower).normalizedScore).toBe(100);
    expect(scoreWithConfig(10, lower).normalizedScore).toBe(0);
    expect(scoreWithConfig(2.5, lower).normalizedScore).toBe(75);
  });

  it("clamps raw scores outside the configured range", () => {
    expect(scoreWithConfig(-20, higher).normalizedScore).toBe(0);
    expect(scoreWithConfig(900, higher).normalizedScore).toBe(100);
  });
});

describe("confirmed game formulas", () => {
  it("maps Noillirk's official worked Daily total", () => {
    expect(scoreGame("noillirk", 1015).normalizedScore).toBe(40.6);
    expect(scoreGame("noillirk", 0).normalizedScore).toBe(0);
    expect(scoreGame("noillirk", 2500).normalizedScore).toBe(100);
  });

  it("maps MapTap's displayed daily total", () => {
    expect(scoreGame("maptap", 845).normalizedScore).toBe(84.5);
    expect(scoreGame("maptap", 0).normalizedScore).toBe(0);
    expect(scoreGame("maptap", 1000).normalizedScore).toBe(100);
  });

  it("maps Fermi multipliers with the proposed log curve", () => {
    expect(scoreGame("fermi", 1).normalizedScore).toBe(100);
    expect(scoreGame("fermi", 1.5).normalizedScore).toBe(94.13);
    expect(scoreGame("fermi", 2).normalizedScore).toBe(89.97);
    expect(scoreGame("fermi", 10).normalizedScore).toBe(66.67);
    expect(scoreGame("fermi", 100).normalizedScore).toBe(33.33);
    expect(scoreGame("fermi", 1000).normalizedScore).toBe(0);
  });

  it("rejects raw scores the games do not report", () => {
    expect(() => scoreGame("krillion", 701)).toThrow(ScoringError);
    expect(() => scoreGame("fermi", 0.92)).toThrow(ScoringError);
    expect(() => scoreGame("maptap", -1)).toThrow(ScoringError);
    expect(() => scoreGame("unknown", 10)).toThrow(ScoringError);
  });

  it("keeps every proposed formula inside 0–100", () => {
    const samples: Array<[string, number[]]> = [
      ["krillion", [0, 10, 150, 309, 440, 700]],
      ["noillirk", [0, 10, 1015, 1800, 2500]],
      ["fermi", [1, 1.01, 1.13, 2.1, 10, 1000]],
      ["maptap", [0, 23, 500, 845, 1000]],
    ];
    for (const [slug, raws] of samples) {
      for (const raw of raws) {
        expectBounds(scoreGame(slug, raw).normalizedScore);
      }
    }
  });
});

describe("closeness illustration", () => {
  it("maps the brief's 0.92 example without treating it as Fermi", () => {
    expect(scoreWithConfig(0.92, closenessExampleScoring).normalizedScore).toBe(92);
    expect(scoreWithConfig(1, closenessExampleScoring).normalizedScore).toBe(100);
    expect(scoreWithConfig(0, closenessExampleScoring).normalizedScore).toBe(0);
    expect(scoreWithConfig(1.4, closenessExampleScoring).normalizedScore).toBe(100);
  });
});

describe("piecewise and placeholder formulas", () => {
  const curve: ScoringConfig = {
    formulaVersion: 1,
    formulaType: "piecewise",
    direction: "higher_is_better",
    minRaw: 0,
    maxRaw: 100,
    params: {
      points: [
        { raw: 0, normalized: 0 },
        { raw: 50, normalized: 80 },
        { raw: 100, normalized: 100 },
      ],
    },
  };

  it("interpolates a custom curve and clamps the ends", () => {
    expect(scoreWithConfig(0, curve).normalizedScore).toBe(0);
    expect(scoreWithConfig(25, curve).normalizedScore).toBe(40);
    expect(scoreWithConfig(50, curve).normalizedScore).toBe(80);
    expect(scoreWithConfig(75, curve).normalizedScore).toBe(90);
    expect(scoreWithConfig(100, curve).normalizedScore).toBe(100);
    expect(scoreWithConfig(-5, curve).normalizedScore).toBe(0);
    expect(scoreWithConfig(140, curve).normalizedScore).toBe(100);
  });

  it("refuses an unconfigured placeholder", () => {
    expect(() =>
      scoreWithConfig(10, {
        formulaVersion: 1,
        formulaType: "placeholder",
        direction: "higher_is_better",
        minRaw: 0,
        maxRaw: 100,
      }),
    ).toThrow(/placeholder/);
  });

  it("scores a new game from config without a registry entry", () => {
    const result = scoreConfiguredGame(50, curve);
    expect(result.normalizedScore).toBe(80);
    expect(result.formulaVersion).toBe(1);
  });
});

describe("invalid input", () => {
  it("rejects non-finite raw scores", () => {
    const config = getGameScoring("krillion").config;
    expect(() => scoreWithConfig(Number.NaN, config)).toThrow(ScoringError);
    expect(() => scoreWithConfig(Number.POSITIVE_INFINITY, config)).toThrow(
      ScoringError,
    );
  });
});
