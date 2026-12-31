import { resolveShareGameDate } from "@/lib/ingest/dates";
import type { ParsedShare } from "@/lib/ingest/types";

const HEADER =
  /Krillion\s+#(\d+)\s*🦐?\s*(\d{1,3})\b/i;
const HEADER_MULTILINE =
  /Krillion\s+#(\d+)\s*🦐?\s*\n\s*(\d{1,3})\b/i;

/**
 * Verified against Krillionaire + Mindclub share examples.
 * Rejects unlimited / archive markers.
 * Game date: explicit date in text, else submission league game day.
 * Puzzle numbers are kept as metadata only — not converted via an epoch.
 */
export function parseKrillionShare(
  text: string,
  fallbackDate?: string,
  reference: Date = new Date(),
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
  if (!fallbackDate) return null;

  const emojiRow = trimmed.match(
    /((?:[🌟🏮🦑🐟🤡🫧⬛🦐🐙🐠🐳⬜]\s*){3,})/u,
  );

  const { gameDate, dateSource } = resolveShareGameDate({
    text: trimmed,
    fallbackDate,
    reference,
  });

  return {
    gameSlug: "krillion",
    gameDate,
    rawScore: score,
    rawMetadata: {
      puzzleNumber: puzzle,
      tiers: emojiRow?.[1]?.replace(/\s+/g, "") ?? null,
      dateSource,
    },
    sourceText: trimmed,
    confidence: dateSource === "share_text" ? "high" : "medium",
  };
}

export function looksLikeKrillion(text: string): boolean {
  return /\bKrillion\b/i.test(text);
}
