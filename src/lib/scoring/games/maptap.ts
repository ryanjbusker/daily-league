import type { ScoringConfig } from "../types";
import { ScoringError } from "../types";

/**
 * League mapping for MapTap's displayed Daily total.
 * Players submit the game's daily score. Distance is not recomputed here.
 */
export const maptapScoring: ScoringConfig = {
  formulaVersion: 1,
  formulaType: "linear",
  direction: "higher_is_better",
  minRaw: 0,
  maxRaw: 1000,
};

export function validateMapTapRaw(raw: number): void {
  if (!Number.isFinite(raw) || raw < 0 || raw > 1000) {
    throw new ScoringError("MapTap raw score must be between 0 and 1000");
  }
}
