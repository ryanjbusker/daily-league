import { ScoringError, type ScoringConfig } from "./types";

/** Reject raw values outside the configured inclusive range. */
export function validateRawAgainstConfig(
  rawScore: number,
  config: ScoringConfig,
): void {
  if (!Number.isFinite(rawScore)) {
    throw new ScoringError("rawScore must be a finite number");
  }
  if (rawScore < config.minRaw || rawScore > config.maxRaw) {
    throw new ScoringError(
      `Raw score must be between ${config.minRaw} and ${config.maxRaw}`,
    );
  }
}
