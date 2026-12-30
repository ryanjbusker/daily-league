import type {
  InputKind,
  ScoringConfig,
  ScoringKind,
  ScoringParams,
} from "@/lib/scoring/types";

export const SCORING_KIND_OPTIONS: Array<{
  value: ScoringKind;
  label: string;
  help: string;
}> = [
  {
    value: "points_max",
    label: "Points out of a max",
    help: "Higher is better. Maps a min–max point total onto 0–100.",
  },
  {
    value: "lower_is_better",
    label: "Lower is better",
    help: "Guesses or strokes. Best (lowest) scores 100; a worst cap scores 0.",
  },
  {
    value: "log_multiplier",
    label: "Multiplier / ratio",
    help: "1.00 is perfect. Uses a log map like Fermi with a configurable worst cap.",
  },
  {
    value: "time",
    label: "Time (faster is better)",
    help: "Best time scores 100; a worst-cap time scores 0. Enter times as mm:ss.",
  },
  {
    value: "percent",
    label: "Percentage accuracy",
    help: "0–100% accuracy. Higher is better.",
  },
];

export function inputKindForScoringKind(kind: ScoringKind): InputKind {
  switch (kind) {
    case "log_multiplier":
      return "decimal";
    case "time":
      return "time";
    case "percent":
      return "percent";
    case "points_max":
    case "lower_is_better":
      return "number";
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

export function scoringKindFromConfig(config: ScoringConfig): ScoringKind {
  const stored = config.params?.scoringKind;
  if (stored) return stored;
  if (config.formulaType === "log_multiplier") return "log_multiplier";
  if (config.direction === "lower_is_better") {
    return config.minRaw === 0 && config.maxRaw > 60 ? "time" : "lower_is_better";
  }
  if (config.minRaw === 0 && config.maxRaw === 100) return "percent";
  return "points_max";
}

export function buildScoringConfigFromKind(input: {
  scoringKind: ScoringKind;
  formulaVersion: number;
  minRaw: number;
  maxRaw: number;
  perfect?: number;
  worst?: number;
  curveExponent?: number;
}): ScoringConfig {
  const curveExponent = input.curveExponent ?? 1;
  const baseParams: ScoringParams = {
    scoringKind: input.scoringKind,
    ...(curveExponent !== 1 ? { curveExponent } : {}),
  };

  switch (input.scoringKind) {
    case "points_max":
      return {
        formulaVersion: input.formulaVersion,
        formulaType: "linear",
        direction: "higher_is_better",
        minRaw: input.minRaw,
        maxRaw: input.maxRaw,
        params: baseParams,
      };
    case "lower_is_better":
    case "time":
      return {
        formulaVersion: input.formulaVersion,
        formulaType: "linear",
        direction: "lower_is_better",
        minRaw: input.minRaw,
        maxRaw: input.maxRaw,
        params: baseParams,
      };
    case "percent":
      return {
        formulaVersion: input.formulaVersion,
        formulaType: "linear",
        direction: "higher_is_better",
        minRaw: 0,
        maxRaw: 100,
        params: baseParams,
      };
    case "log_multiplier": {
      const perfect = input.perfect ?? input.minRaw;
      const worst = input.worst ?? input.maxRaw;
      return {
        formulaVersion: input.formulaVersion,
        formulaType: "log_multiplier",
        direction: "lower_is_better",
        minRaw: perfect,
        maxRaw: worst,
        params: {
          ...baseParams,
          perfect,
          worst,
        },
      };
    }
    default: {
      const exhaustive: never = input.scoringKind;
      return exhaustive;
    }
  }
}
