import { resolveShareGameDate } from "@/lib/ingest/dates";
import type { ParsedShare, ParserConfig } from "@/lib/ingest/types";

export function parseRegexShare(
  text: string,
  slug: string,
  config: Extract<ParserConfig, { mode: "regex" }>,
  fallbackDate?: string,
  reference: Date = new Date(),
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

  if (!fallbackDate) return null;

  let gameDate = fallbackDate;
  let dateSource: "share_text" | "league_game_day" | "regex_date" =
    "league_game_day";
  if (dateGroup && /^\d{4}-\d{2}-\d{2}$/.test(dateGroup)) {
    gameDate = dateGroup;
    dateSource = "regex_date";
  } else {
    const resolved = resolveShareGameDate({
      text: text.trim(),
      fallbackDate,
      reference,
    });
    gameDate = resolved.gameDate;
    dateSource = resolved.dateSource;
  }

  return {
    gameSlug: slug,
    gameDate,
    rawScore,
    rawMetadata: {
      groups: match.groups,
      puzzleNumber: puzzle != null ? Number(puzzle) : null,
      dateSource,
      // puzzleEpoch in parser config is ignored for dating (kept for display only).
      puzzleEpochIgnored: Boolean(config.puzzleEpoch),
    },
    sourceText: text.trim(),
    confidence: dateSource === "league_game_day" ? "medium" : "high",
  };
}
