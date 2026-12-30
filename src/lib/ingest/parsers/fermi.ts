import { puzzleNumberToDate } from "@/lib/ingest/dates";
import type { ParsedShare } from "@/lib/ingest/types";

/**
 * Fermi puzzle→date epoch is approximate (see docs/SHARE_FORMATS.md).
 * Retune KR here if Gray confirms day 1.
 */
export const FERMI_EPOCH = "2026-07-26";

export function parseFermiShare(
  text: string,
  fallbackDate?: string,
): ParsedShare | null {
  const trimmed = text.trim();
  const header = trimmed.match(/Fermi\s*[·•-]?\s*No\.?\s*(\d+)/i);
  if (!header) return null;
  const puzzle = Number(header[1]);

  const scoreMatch = trimmed.match(
    /(\d+(?:\.\d+)?)\s*×\s*score/i,
  );
  if (!scoreMatch) return null;
  const rawScore = Number(scoreMatch[1]);
  if (!(rawScore >= 1 && rawScore <= 1000)) return null;

  const factors: number[] = [];
  for (const line of trimmed.matchAll(
    /^\s*0?([1-9])\s+(\d+(?:\.\d+)?)\s*×/gim,
  )) {
    factors.push(Number(line[2]));
  }

  const percentile = trimmed.match(/top\s+(\d+(?:\.\d+)?)\s*%/i)?.[1];

  let gameDate = fallbackDate;
  let dateSource = "fallback";
  try {
    gameDate = puzzleNumberToDate(FERMI_EPOCH, puzzle);
    dateSource = "puzzle_epoch_unverified";
  } catch {
    if (!gameDate) return null;
  }

  return {
    gameSlug: "fermi",
    gameDate: gameDate!,
    rawScore,
    rawMetadata: {
      puzzleNumber: puzzle,
      factors,
      percentile: percentile ? Number(percentile) : null,
      dateSource,
    },
    sourceText: trimmed,
    confidence: dateSource === "puzzle_epoch_unverified" ? "medium" : "low",
  };
}

export function looksLikeFermi(text: string): boolean {
  return /\bFermi\b/i.test(text) && /No\.?\s*\d+/i.test(text);
}
