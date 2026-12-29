/**
 * Participation is submitted games divided by expected games.
 * Missing submissions stay missing. They are not converted into zeros.
 */
export function participationRate(submitted: number, expected: number): number | null {
  if (!Number.isFinite(submitted) || !Number.isFinite(expected)) {
    throw new Error("Participation counts must be finite numbers");
  }
  if (submitted < 0 || expected < 0) {
    throw new Error("Participation counts must be zero or greater");
  }
  if (expected === 0) return null;
  if (submitted > expected) {
    throw new Error("Submitted games cannot exceed expected games");
  }
  return Math.round((submitted / expected) * 10000) / 10000;
}
