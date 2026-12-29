import type { ScoringConfig } from "../types";
import { ScoringError } from "../types";

/**
 * League mapping for Krillion's displayed daily total.
 * Theoretical range is 0–700. The linear map is a proposal, not a measured curve.
 */
export const krillionScoring: ScoringConfig = {
  formulaVersion: 1,
  formulaType: "linear",
  direction: "higher_is_better",
  minRaw: 0,
  maxRaw: 700,
};

export function validateKrillionRaw(raw: number): void {
  if (!Number.isFinite(raw) || raw < 0 || raw > 700) {
    throw new ScoringError("Krillion raw score must be between 0 and 700");
  }
}
