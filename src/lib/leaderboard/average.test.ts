import { describe, expect, it } from "vitest";
import { formatWeightBadge, weightedAverage } from "./average";

describe("weightedAverage", () => {
  it("averages only the scores it is given", () => {
    expect(
      weightedAverage([
        { normalizedScore: 62.86, weight: 1 },
        { normalizedScore: 84.5, weight: 1 },
      ]),
    ).toBe(73.68);
  });

  it("does not treat a missing game as zero", () => {
    const submittedOnly = weightedAverage([{ normalizedScore: 90, weight: 1 }]);
    const missingAsZero = weightedAverage([
      { normalizedScore: 90, weight: 1 },
      { normalizedScore: 0, weight: 1 },
    ]);
    expect(submittedOnly).toBe(90);
    expect(missingAsZero).toBe(45);
  });

  it("returns null when nothing was submitted", () => {
    expect(weightedAverage([])).toBeNull();
  });

  it("honors unequal weights", () => {
    expect(
      weightedAverage([
        { normalizedScore: 100, weight: 3 },
        { normalizedScore: 0, weight: 1 },
      ]),
    ).toBe(75);
  });

  it("formats live weight badges", () => {
    expect(formatWeightBadge(1)).toBe("x1");
    expect(formatWeightBadge(1.5)).toBe("x1.5");
  });
});
