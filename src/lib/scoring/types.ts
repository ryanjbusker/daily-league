export type ScoreDirection = "higher_is_better" | "lower_is_better";

export type FormulaType =
  | "linear"
  | "closeness"
  | "log_multiplier"
  | "piecewise"
  | "placeholder";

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
