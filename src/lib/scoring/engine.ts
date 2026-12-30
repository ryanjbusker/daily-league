import {
  ScoringError,
  type PiecewisePoint,
  type ScoreResult,
  type ScoringConfig,
} from "./types";

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Round a normalized score to two decimal places, then keep it inside 0–100. */
export function roundNormalized(value: number): number {
  return clamp(Math.round(value * 100) / 100, 0, 100);
}

function assertFinite(value: number, label: string): void {
  if (!Number.isFinite(value)) {
    throw new ScoringError(`${label} must be a finite number`);
  }
}

function assertConfig(config: ScoringConfig): void {
  assertFinite(config.formulaVersion, "formulaVersion");
  assertFinite(config.minRaw, "minRaw");
  assertFinite(config.maxRaw, "maxRaw");
  if (config.maxRaw < config.minRaw) {
    throw new ScoringError("maxRaw must be greater than or equal to minRaw");
  }
  const curve = config.params?.curveExponent;
  if (curve !== undefined) {
    assertFinite(curve, "curveExponent");
    if (curve <= 0) {
      throw new ScoringError("curveExponent must be greater than 0");
    }
  }
}

/**
 * Apply an optional curve to a 0–1 ratio.
 * Exponent > 1 keeps mid scores lower and rewards the top end more.
 */
export function applyCurve(ratio: number, curveExponent = 1): number {
  const clamped = clamp(ratio, 0, 1);
  if (curveExponent === 1) return clamped;
  return clamp(Math.pow(clamped, curveExponent), 0, 1);
}

function linearScore(raw: number, config: ScoringConfig): number {
  const span = config.maxRaw - config.minRaw;
  if (span === 0) {
    throw new ScoringError("linear scoring requires maxRaw to differ from minRaw");
  }
  const clamped = clamp(raw, config.minRaw, config.maxRaw);
  const ratio =
    config.direction === "higher_is_better"
      ? (clamped - config.minRaw) / span
      : (config.maxRaw - clamped) / span;
  return applyCurve(ratio, config.params?.curveExponent) * 100;
}

function closenessScore(raw: number, config: ScoringConfig): number {
  const perfect = config.params?.perfect ?? 1;
  assertFinite(perfect, "perfect");
  if (perfect === 0) {
    throw new ScoringError("closeness scoring requires a non-zero perfect value");
  }
  if (config.direction !== "higher_is_better") {
    throw new ScoringError("closeness scoring is higher-is-better");
  }
  const ratio = clamp(raw / perfect, 0, 1);
  return applyCurve(ratio, config.params?.curveExponent) * 100;
}

function logMultiplierScore(raw: number, config: ScoringConfig): number {
  if (config.direction !== "lower_is_better") {
    throw new ScoringError("log-multiplier scoring is lower-is-better");
  }
  const perfect = config.params?.perfect ?? config.minRaw;
  const worst = config.params?.worst ?? config.maxRaw;
  assertFinite(perfect, "perfect");
  assertFinite(worst, "worst");
  if (perfect <= 0 || worst <= perfect) {
    throw new ScoringError(
      "log-multiplier scoring requires 0 < perfect < worst",
    );
  }
  const clamped = clamp(raw, perfect, worst);
  const ratio = Math.log(clamped / perfect) / Math.log(worst / perfect);
  // ratio 0 at perfect → score 100; ratio 1 at worst → score 0
  return applyCurve(1 - ratio, config.params?.curveExponent) * 100;
}

function interpolate(raw: number, points: PiecewisePoint[]): number {
  const sorted = [...points].sort((a, b) => a.raw - b.raw);
  if (sorted.length < 2) {
    throw new ScoringError("piecewise scoring requires at least two points");
  }
  for (const point of sorted) {
    assertFinite(point.raw, "piecewise raw");
    assertFinite(point.normalized, "piecewise normalized");
  }
  if (raw <= sorted[0].raw) return sorted[0].normalized;
  const last = sorted[sorted.length - 1];
  if (raw >= last.raw) return last.normalized;

  for (let index = 1; index < sorted.length; index += 1) {
    const right = sorted[index];
    const left = sorted[index - 1];
    if (raw > right.raw) continue;
    const span = right.raw - left.raw;
    if (span === 0) return right.normalized;
    const t = (raw - left.raw) / span;
    return left.normalized + t * (right.normalized - left.normalized);
  }
  return last.normalized;
}

function piecewiseScore(raw: number, config: ScoringConfig): number {
  const points = config.params?.points;
  if (!points) {
    throw new ScoringError("piecewise scoring requires params.points");
  }
  return interpolate(raw, points);
}

/**
 * Convert a raw game score into a 0–100 league score.
 * The formula comes from config, not from a game name, so a new game can be
 * added by configuration without changing leaderboard code.
 */
export function scoreWithConfig(
  rawScore: number,
  config: ScoringConfig,
): ScoreResult {
  assertFinite(rawScore, "rawScore");
  assertConfig(config);

  let normalized: number;
  switch (config.formulaType) {
    case "linear":
      normalized = linearScore(rawScore, config);
      break;
    case "closeness":
      normalized = closenessScore(rawScore, config);
      break;
    case "log_multiplier":
      normalized = logMultiplierScore(rawScore, config);
      break;
    case "piecewise":
      normalized = piecewiseScore(rawScore, config);
      break;
    case "placeholder":
      throw new ScoringError(
        "This scoring formula is a placeholder and is not configured",
      );
    default: {
      const exhaustive: never = config.formulaType;
      throw new ScoringError(`Unknown formula type: ${exhaustive}`);
    }
  }

  return {
    rawScore,
    normalizedScore: roundNormalized(normalized),
    formulaVersion: config.formulaVersion,
    formulaType: config.formulaType,
  };
}
