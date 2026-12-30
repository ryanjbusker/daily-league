import { puzzleNumberToDate } from "@/lib/ingest/dates";
import type { ParsedShare, ParserConfig } from "@/lib/ingest/types";

export function parseRegexShare(
  text: string,
  slug: string,
  config: Extract<ParserConfig, { mode: "regex" }>,
  fallbackDate?: string,
): ParsedShare | null {
  let regex: RegExp;
  try {
    regex = new RegExp(config.pattern, "im");
  } catch {
    return null;
  }
  const match = text.trim().match(regex);
  if (!match || !match.groups) return null;

  const scoreKey = config.scoreGroup ?? "score";
  const scoreRaw = match.groups[scoreKey];
  if (scoreRaw === undefined) return null;
  const rawScore = Number(scoreRaw);
  if (!Number.isFinite(rawScore)) return null;

  const puzzleKey = config.puzzleGroup ?? "puzzle";
  const dateKey = config.dateGroup ?? "date";
  const puzzle = match.groups[puzzleKey];
  const dateGroup = match.groups[dateKey];

  let gameDate = fallbackDate;
  let dateSource = "fallback";
  if (dateGroup && /^\d{4}-\d{2}-\d{2}$/.test(dateGroup)) {
    gameDate = dateGroup;
    dateSource = "regex_date";
  } else if (puzzle && config.puzzleEpoch) {
    try {
      gameDate = puzzleNumberToDate(config.puzzleEpoch, Number(puzzle));
      dateSource = "regex_puzzle_epoch";
    } catch {
      /* keep fallback */
    }
  }
  if (!gameDate) return null;

  return {
    gameSlug: slug,
    gameDate,
    rawScore,
    rawMetadata: {
      groups: match.groups,
      dateSource,
    },
    sourceText: text.trim(),
    confidence: dateSource === "fallback" ? "low" : "medium",
  };
}
