export interface RescorePreviewSample {
  resultId: string;
  playerName: string;
  gameDate: string;
  rawScore: number;
  previousNormalized: number;
  newNormalized: number;
  previousFormulaVersion: number;
}

export interface RescorePreview {
  resultCount: number;
  changedCount: number;
  samples: RescorePreviewSample[];
  targetFormulaVersion: number;
  targetScoringConfigId: string;
}
