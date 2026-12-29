import type { ScoringConfig } from "../types";
import { ScoringError } from "../types";

/**
 * League mapping for Noillirk's displayed Daily point total.
 * Perfect Daily is 2,500. Challenges that compare people pulled are out of scope.
 */
export const noillirkScoring: ScoringConfig = {
  formulaVersion: 1,
  formulaType: "linear",
  direction: "higher_is_better",
  minRaw: 0,
  maxRaw: 2500,
};

export function validateNoillirkRaw(raw: number): void {
  if (!Number.isFinite(raw) || raw < 0 || raw > 2500) {
    throw new ScoringError("Noillirk raw score must be between 0 and 2500");
  }
}
