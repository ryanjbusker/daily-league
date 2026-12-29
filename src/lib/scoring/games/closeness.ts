import type { ScoringConfig } from "../types";

/**
 * Illustration from the product brief: 0.92 of a perfect 1.00 maps to 92.00.
 * This is not Fermi.gg's reported score. Fermi reports a multiplier of 1.00 or
 * higher. Kept so the brief's example stays executable and separate.
 */
export const closenessExampleScoring: ScoringConfig = {
  formulaVersion: 1,
  formulaType: "closeness",
  direction: "higher_is_better",
  minRaw: 0,
  maxRaw: 1,
  params: { perfect: 1 },
};
