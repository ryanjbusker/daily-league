import type { FormulaType, ScoreDirection, ScoringConfig, ScoringParams } from "./types";

export function scoringConfigFromRow(row: {
  version: number;
  formula_type: string;
  direction: string;
  min_raw: string;
  max_raw: string;
  params: ScoringParams | null;
}): ScoringConfig {
  return {
    formulaVersion: row.version,
    formulaType: row.formula_type as FormulaType,
    direction: row.direction as ScoreDirection,
    minRaw: Number(row.min_raw),
    maxRaw: Number(row.max_raw),
    params: row.params ?? {},
  };
}
