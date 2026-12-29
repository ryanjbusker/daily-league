import { describe, expect, it } from "vitest";
import { participationRate } from "./participation";

describe("participationRate", () => {
  it("counts submitted games against expected games", () => {
    expect(participationRate(3, 4)).toBe(0.75);
  });

  it("returns null when no games were expected", () => {
    expect(participationRate(0, 0)).toBeNull();
  });

  it("rejects impossible counts", () => {
    expect(() => participationRate(5, 4)).toThrow();
    expect(() => participationRate(-1, 4)).toThrow();
  });
});
