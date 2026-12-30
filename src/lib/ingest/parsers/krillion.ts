import { puzzleNumberToDate } from "@/lib/ingest/dates";
import type { ParsedShare } from "@/lib/ingest/types";

/** Krillion Daily #1 = 16 Jul 2026 (krillion.wiki glossary). */
export const KRILLION_EPOCH = "2026-07-16";

const HEADER =
  /Krillion\s+#(\d+)\s*🦐?\s*(\d{1,3})\b/i;
const HEADER_MULTILINE =
  /Krillion\s+#(\d+)\s*🦐?\s*\n\s*(\d{1,3})\b/i;

/**
 * Verified against Krillionaire + Mindclub share examples.
 * Rejects unlimited / archive markers.
 */
export function parseKrillionShare(
  text: string,
  fallbackDate?: string,
): ParsedShare | null {
  const trimmed = text.trim();
  if (/Krillion\s*[∞♾]/i.test(trimmed) || /unlimited/i.test(trimmed)) {
    return null;
  }

  let puzzle: number | null = null;
  let score: number | null = null;
  let match = trimmed.match(HEADER);
  if (match) {
    puzzle = Number(match[1]);
    score = Number(match[2]);
  } else {
    match = trimmed.match(HEADER_MULTILINE);
    if (match) {
      puzzle = Number(match[1]);
      score = Number(match[2]);
    }
  }
  if (puzzle === null || score === null) return null;
  if (score < 0 || score > 700) return null;

  const emojiRow = trimmed.match(
    /((?:[🌟🏮🦑🐟🤡🫧⬛🦐🐙🐠🐳⬜]\s*){3,})/u,
  );

  let gameDate = fallbackDate;
  let dateSource: string = "fallback";
  try {
    gameDate = puzzleNumberToDate(KRILLION_EPOCH, puzzle);
    dateSource = "puzzle_epoch";
  } catch {
    if (!gameDate) return null;
  }

  return {
    gameSlug: "krillion",
    gameDate: gameDate!,
    rawScore: score,
    rawMetadata: {
      puzzleNumber: puzzle,
      tiers: emojiRow?.[1]?.replace(/\s+/g, "") ?? null,
      dateSource,
    },
    sourceText: trimmed,
    confidence: dateSource === "puzzle_epoch" ? "high" : "medium",
  };
}

export function looksLikeKrillion(text: string): boolean {
  return /\bKrillion\b/i.test(text);
}
