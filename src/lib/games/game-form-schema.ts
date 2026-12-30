import { z } from "zod";
import {
  buildScoringConfigFromKind,
  inputKindForScoringKind,
} from "@/lib/games/scoring-kind";
import { parseTimeToSeconds } from "@/lib/scoring/time";
import type { ScoringConfig, ScoringKind } from "@/lib/scoring/types";

const scoringKindSchema = z.enum([
  "points_max",
  "lower_is_better",
  "log_multiplier",
  "time",
  "percent",
]);

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .refine(
    (value) => value === "" || /^https?:\/\//i.test(value),
    "URL must start with http:// or https://",
  )
  .transform((value) => (value === "" ? null : value));

function finiteNumber(label: string) {
  return z.coerce.number().refine(Number.isFinite, `${label} must be a number`);
}

const baseFields = {
  name: z.string().trim().min(2, "Name is too short").max(80, "Name is too long"),
  url: optionalUrl,
  description: z.string().trim().max(500).default(""),
  scoringKind: scoringKindSchema,
  weight: finiteNumber("Weight").refine((value) => value > 0, "Weight must be positive"),
  curveExponent: finiteNumber("Curve")
    .min(0.25, "Curve must be at least 0.25")
    .max(4, "Curve must be at most 4")
    .default(1),
  minRaw: finiteNumber("Minimum").optional(),
  maxRaw: finiteNumber("Maximum").optional(),
  perfect: finiteNumber("Perfect").optional(),
  worst: finiteNumber("Worst").optional(),
  bestTime: z.string().optional(),
  worstTime: z.string().optional(),
  /** Custom games only: none | regex */
  parserMode: z.enum(["none", "regex"]).default("none"),
  parserPattern: z.string().trim().max(500).optional(),
  parserHeader: z.string().trim().max(80).optional(),
  parserPuzzleEpoch: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$|^$/, "Epoch must be YYYY-MM-DD")
    .optional(),
  /** Comma or newline separated Chrome match patterns, e.g. https://example.com/* */
  sitePatterns: z.string().trim().max(1000).optional(),
};

export const gameFormSchema = z
  .object(baseFields)
  .superRefine((value, ctx) => {
    const kind = value.scoringKind;
    if (kind === "points_max" || kind === "lower_is_better") {
      if (value.minRaw === undefined) {
        ctx.addIssue({ code: "custom", path: ["minRaw"], message: "Minimum is required" });
      }
      if (value.maxRaw === undefined) {
        ctx.addIssue({ code: "custom", path: ["maxRaw"], message: "Maximum is required" });
      }
      if (
        value.minRaw !== undefined &&
        value.maxRaw !== undefined &&
        value.maxRaw <= value.minRaw
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["maxRaw"],
          message: "Maximum must be greater than minimum",
        });
      }
    }

    if (kind === "log_multiplier") {
      const perfect = value.perfect;
      const worst = value.worst;
      if (perfect === undefined) {
        ctx.addIssue({ code: "custom", path: ["perfect"], message: "Perfect value is required" });
      } else if (perfect <= 0) {
        ctx.addIssue({
          code: "custom",
          path: ["perfect"],
          message: "Perfect must be greater than 0",
        });
      }
      if (worst === undefined) {
        ctx.addIssue({ code: "custom", path: ["worst"], message: "Worst cap is required" });
      } else if (perfect !== undefined && worst <= perfect) {
        ctx.addIssue({
          code: "custom",
          path: ["worst"],
          message: "Worst must be greater than perfect",
        });
      }
    }

    if (kind === "time") {
      let best = 0;
      let worst = 0;
      try {
        best = parseTimeToSeconds(value.bestTime ?? "");
      } catch (error) {
        ctx.addIssue({
          code: "custom",
          path: ["bestTime"],
          message: error instanceof Error ? error.message : "Invalid best time",
        });
        return;
      }
      try {
        worst = parseTimeToSeconds(value.worstTime ?? "");
      } catch (error) {
        ctx.addIssue({
          code: "custom",
          path: ["worstTime"],
          message: error instanceof Error ? error.message : "Invalid worst time",
        });
        return;
      }
      if (worst <= best) {
        ctx.addIssue({
          code: "custom",
          path: ["worstTime"],
          message: "Worst time must be slower than the best time",
        });
      }
    }
  });

export type GameFormValues = z.infer<typeof gameFormSchema>;

export function gameFormToParserConfig(values: GameFormValues): Record<string, unknown> {
  if (values.parserMode !== "regex" || !values.parserPattern?.trim()) {
    return { mode: "none" };
  }
  return {
    mode: "regex",
    pattern: values.parserPattern.trim(),
    ...(values.parserHeader?.trim()
      ? { header: values.parserHeader.trim() }
      : {}),
    ...(values.parserPuzzleEpoch?.trim()
      ? { puzzleEpoch: values.parserPuzzleEpoch.trim() }
      : {}),
    scoreGroup: "score",
    puzzleGroup: "puzzle",
    dateGroup: "date",
  };
}

export function gameFormToSitePatterns(values: GameFormValues): string[] {
  const raw = values.sitePatterns?.trim() ?? "";
  if (!raw) return [];
  return raw
    .split(/[\n,]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 20);
}

export function gameFormToScoringConfig(
  values: GameFormValues,
  formulaVersion: number,
): { config: ScoringConfig; inputKind: ReturnType<typeof inputKindForScoringKind> } {
  const kind = values.scoringKind as ScoringKind;
  let minRaw = values.minRaw ?? 0;
  let maxRaw = values.maxRaw ?? 100;
  let perfect = values.perfect;
  let worst = values.worst;

  if (kind === "time") {
    minRaw = parseTimeToSeconds(values.bestTime ?? "0:00");
    maxRaw = parseTimeToSeconds(values.worstTime ?? "1:00");
  }
  if (kind === "percent") {
    minRaw = 0;
    maxRaw = 100;
  }
  if (kind === "log_multiplier") {
    perfect = values.perfect ?? 1;
    worst = values.worst ?? 1000;
    minRaw = perfect;
    maxRaw = worst;
  }

  const config = buildScoringConfigFromKind({
    scoringKind: kind,
    formulaVersion,
    minRaw,
    maxRaw,
    perfect,
    worst,
    curveExponent: values.curveExponent,
  });

  return {
    config,
    inputKind: inputKindForScoringKind(kind),
  };
}

export function slugifyGameName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return slug || "game";
}
