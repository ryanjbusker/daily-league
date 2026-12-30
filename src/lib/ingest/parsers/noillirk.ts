import { puzzleNumberToDate } from "@/lib/ingest/dates";
import type { ParsedShare } from "@/lib/ingest/types";

/** Noillirk Daily #1 = 15 Oct 2026 (official how-to-play). */
export const NOILLIRK_EPOCH = "2026-10-15";

/**
 * Official share shows people pulled (🧍N/100), not points.
 * League raw score is Daily points; official mapping is 25 points → 1 person.
 */
export function parseNoillirkShare(
  text: string,
  fallbackDate?: string,
): ParsedShare | null {
  const trimmed = text.trim();
  if (/Noillirk\s+Unlimited/i.test(trimmed)) return null;

  const match = trimmed.match(
    /Noillirk\s+#(\d+)\s*[·•-]?\s*🧍?\s*(\d{1,3})\s*\/\s*100/i,
  );
  if (!match) return null;

  const puzzle = Number(match[1]);
  const people = Number(match[2]);
  if (people < 0 || people > 100) return null;

  const rawScore = people * 25;
  const title = trimmed.match(/\n([A-Za-z][A-Za-z ',-]{1,40})\n/)?.[1]?.trim();
  const bands = trimmed.match(/[🔵⚪🟣🟠⚫🟡🔴🟩⬜⬛]+/u)?.[0] ?? null;

  let gameDate = fallbackDate;
  let dateSource = "fallback";
  try {
    gameDate = puzzleNumberToDate(NOILLIRK_EPOCH, puzzle);
    dateSource = "puzzle_epoch";
  } catch {
    if (!gameDate) return null;
  }

  return {
    gameSlug: "noillirk",
    gameDate: gameDate!,
    rawScore,
    rawMetadata: {
      puzzleNumber: puzzle,
      peoplePulled: people,
      pointsFromPeople: rawScore,
      title: title ?? null,
      bands,
      dateSource,
    },
    sourceText: trimmed,
    confidence: "high",
  };
}

export function looksLikeNoillirk(text: string): boolean {
  return /\bNoillirk\b/i.test(text);
}
