import {
  gameFormToScoringConfig,
  type GameFormValues,
} from "@/lib/games/game-form-schema";
import type { ScoringConfig } from "@/lib/scoring/types";

/** Compare scoring payloads without caring about formulaVersion. */
export function configsEqual(a: ScoringConfig, b: ScoringConfig): boolean {
  return (
    a.formulaType === b.formulaType &&
    a.direction === b.direction &&
    a.minRaw === b.minRaw &&
    a.maxRaw === b.maxRaw &&
    JSON.stringify(a.params ?? {}) === JSON.stringify(b.params ?? {})
  );
}

/** True when the edit form's scoring fields differ from the saved defaults. */
export function scoringFormChanged(
  current: GameFormValues,
  defaults: GameFormValues,
): boolean {
  try {
    const next = gameFormToScoringConfig(current, 1).config;
    const previous = gameFormToScoringConfig(defaults, 1).config;
    return !configsEqual(next, previous);
  } catch {
    // Invalid form values: treat as changed so the apply-mode UI still appears.
    return true;
  }
}

export type ScoringApplyMode = "rescore_all" | "new_only";
