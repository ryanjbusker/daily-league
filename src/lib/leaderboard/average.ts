export interface WeightedScore {
  normalizedScore: number;
  weight: number;
}

/**
 * Weighted average of normalized scores.
 * Callers pass only submitted results. A missing game is omitted, not scored as 0.
 * Returns null when there is nothing to average.
 */
export function weightedAverage(entries: WeightedScore[]): number | null {
  if (entries.length === 0) return null;

  let weightSum = 0;
  let scoreSum = 0;
  for (const entry of entries) {
    if (!Number.isFinite(entry.normalizedScore) || !Number.isFinite(entry.weight)) {
      throw new Error("Leaderboard entries must be finite numbers");
    }
    if (entry.weight <= 0) {
      throw new Error("Leaderboard weights must be greater than 0");
    }
    if (entry.normalizedScore < 0 || entry.normalizedScore > 100) {
      throw new Error("Normalized scores must be between 0 and 100");
    }
    weightSum += entry.weight;
    scoreSum += entry.normalizedScore * entry.weight;
  }

  return Math.round((scoreSum / weightSum) * 100) / 100;
}
