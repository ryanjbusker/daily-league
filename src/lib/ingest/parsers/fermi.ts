import { resolveShareGameDate } from "@/lib/ingest/dates";
import type { ParsedShare } from "@/lib/ingest/types";

/**
 * Fermi puzzle numbers are NOT a fixed offset from a calendar date
 * (verified Dec 31 2026: homepage "#158 - December 31" vs example
 * "No. 005 - July 27th" cannot share one epoch). Date comes from share
 * text when present, otherwise the submission league game day.
 */
export function parseFermiShare(
  text: string,
  fallbackDate?: string,
  reference: Date = new Date(),
): ParsedShare | null {
  const trimmed = text.trim();
  const header = trimmed.match(/Fermi\s*[·•#-]?\s*(?:No\.?\s*)?(\d+)/i);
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
    /^\s*0?([1-9])\s+[↑↓]?\s*([\d,]+(?:\.\d+)?)\s*×/gim,
  )) {
    factors.push(Number(line[2].replace(/,/g, "")));
  }

  const percentile = trimmed.match(/top\s+(\d+(?:\.\d+)?)\s*%/i)?.[1];

  if (!fallbackDate) return null;
  const { gameDate, dateSource } = resolveShareGameDate({
    text: trimmed,
    fallbackDate,
    reference,
  });

  return {
    gameSlug: "fermi",
    gameDate,
    rawScore,
    rawMetadata: {
      puzzleNumber: puzzle,
      factors,
      percentile: percentile ? Number(percentile) : null,
      dateSource,
    },
    sourceText: trimmed,
    confidence: dateSource === "share_text" ? "high" : "medium",
  };
}

export function looksLikeFermi(text: string): boolean {
  return /\bFermi\b/i.test(text) && /(?:No\.?\s*|#)\s*\d+/i.test(text);
}
