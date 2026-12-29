import type { ScoringConfig } from "../types";
import { ScoringError } from "../types";

/**
 * League mapping for Fermi's displayed daily multiplier.
 * The game reports a lower-is-better multiplier, perfect at 1.00, and the live
 * client caps the daily score at 1000. The log map is a league proposal: the
 * game's own chart is logarithmic, and a linear map of a 1–1000 scale would
 * squash ordinary days near 100. Gray still needs to confirm this curve.
 */
export const fermiScoring: ScoringConfig = {
  formulaVersion: 1,
  formulaType: "log_multiplier",
  direction: "lower_is_better",
  minRaw: 1,
  maxRaw: 1000,
  params: {
    perfect: 1,
    worst: 1000,
  },
};

export function validateFermiRaw(raw: number): void {
  if (!Number.isFinite(raw) || raw < 1 || raw > 1000) {
    throw new ScoringError(
      "Fermi raw score must be a daily multiplier from 1.00 to 1000",
    );
  }
}
