export type ScoreDirection = "higher_is_better" | "lower_is_better";

export type FormulaType =
  | "linear"
  | "closeness"
  | "log_multiplier"
  | "piecewise"
  | "placeholder";

/** How the submit form should collect the raw value. */
export type InputKind = "number" | "decimal" | "time" | "percent";

/**
 * UI-facing scoring kinds that map onto the engine formula types.
 * Stored in scoring_configs.params.scoringKind for edit round-trips.
 */
export type ScoringKind =
  | "points_max"
  | "lower_is_better"
  | "log_multiplier"
  | "time"
  | "percent";

export interface PiecewisePoint {
  raw: number;
  normalized: number;
}

export interface ScoringParams {
  /** Perfect raw value for closeness and log-multiplier formulas. */
  perfect?: number;
  /** Worst raw value that maps to 0 for a log-multiplier formula. */
  worst?: number;
  /** Control points for a custom piecewise curve. */
  points?: PiecewisePoint[];
  /**
   * Nonlinear curve on the 0–1 ratio before scaling to 0–100.
   * 1 = linear. Greater than 1 rewards the top end more.
   */
  curveExponent?: number;
  /** Which Add/Edit picker option produced this config. */
  scoringKind?: ScoringKind;
}

export interface ScoringConfig {
  formulaVersion: number;
  formulaType: FormulaType;
  direction: ScoreDirection;
  minRaw: number;
  maxRaw: number;
  params?: ScoringParams;
}

export interface ScoreResult {
  rawScore: number;
  normalizedScore: number;
  formulaVersion: number;
  formulaType: FormulaType;
}

export class ScoringError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScoringError";
  }
}
