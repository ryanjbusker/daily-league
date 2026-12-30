import { parseMonthDay } from "@/lib/ingest/dates";
import type { ParsedShare } from "@/lib/ingest/types";

export function parseMapTapShare(
  text: string,
  reference: Date = new Date(),
): ParsedShare | null {
  const trimmed = text.trim();
  if (!/maptap\.gg/i.test(trimmed)) return null;

  const header = trimmed.match(
    /(?:www\.)?maptap\.gg\s+([A-Za-z]+\s+\d{1,2}(?:,?\s*\d{4})?)/i,
  );
  if (!header) return null;

  const final = trimmed.match(/Final\s+score:\s*(\d{1,4})/i);
  if (!final) return null;
  const rawScore = Number(final[1]);
  if (rawScore < 0 || rawScore > 1000) return null;

  let gameDate: string;
  try {
    gameDate = parseMonthDay(header[1], reference);
  } catch {
    return null;
  }

  const roundsLine = trimmed
    .split(/\n/)
    .map((line) => line.trim())
    .find((line) => /^\d{1,3}\D+\d{1,3}/.test(line) && !/final/i.test(line));
  const rounds =
    roundsLine
      ?.match(/\d{1,3}/g)
      ?.map(Number)
      .slice(0, 5) ?? [];

  return {
    gameSlug: "maptap",
    gameDate,
    rawScore,
    rawMetadata: {
      rounds,
      headerDate: header[1],
      dateSource: "share_header",
    },
    sourceText: trimmed,
    confidence: "high",
  };
}

export function looksLikeMapTap(text: string): boolean {
  return /maptap\.gg/i.test(text);
}
