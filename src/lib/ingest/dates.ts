/** Add (puzzleNumber - 1) days to an epoch YYYY-MM-DD (noon UTC to avoid DST edges). */
export function puzzleNumberToDate(epochYmd: string, puzzleNumber: number): string {
  if (!Number.isInteger(puzzleNumber) || puzzleNumber < 1) {
    throw new Error("Puzzle number must be a positive integer");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(epochYmd)) {
    throw new Error("Epoch must be YYYY-MM-DD");
  }
  const start = new Date(`${epochYmd}T12:00:00.000Z`);
  start.setUTCDate(start.getUTCDate() + (puzzleNumber - 1));
  return start.toISOString().slice(0, 10);
}

const MONTHS: Record<string, number> = {
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  may: 5,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

/** Parse "June 18" / "July 20" / "July 27th, 2026" using a reference instant for the year. */
export function parseMonthDay(
  monthDay: string,
  reference: Date = new Date(),
): string {
  const match = monthDay
    .trim()
    .match(/^([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s*(\d{4}))?$/i);
  if (!match) throw new Error(`Unrecognized month/day: ${monthDay}`);
  const month = MONTHS[match[1].toLowerCase()];
  if (!month) throw new Error(`Unrecognized month: ${match[1]}`);
  const day = Number(match[2]);
  let year = match[3] ? Number(match[3]) : reference.getUTCFullYear();
  let iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const asDate = new Date(`${iso}T12:00:00.000Z`);
  if (Number.isNaN(asDate.getTime())) throw new Error(`Invalid date: ${monthDay}`);
  // If the parsed date is more than ~2 days in the future vs reference, roll back a year
  // (MapTap share in early January referring to December).
  if (!match[3] && asDate.getTime() - reference.getTime() > 2 * 86_400_000) {
    year -= 1;
    iso = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  return iso;
}

const EXPLICIT_DATE_PATTERNS: RegExp[] = [
  // ISO
  /\b(\d{4}-\d{2}-\d{2})\b/,
  // December 31, 2026 / July 27th, 2026 / Dec 31 2026
  /\b((?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4})?)\b/i,
];

/**
 * Pull an explicit calendar date from share text when the game includes one.
 * Does not guess from puzzle numbers — those are not a fixed offset from a date.
 */
export function extractExplicitShareDate(
  text: string,
  reference: Date = new Date(),
): string | null {
  for (const pattern of EXPLICIT_DATE_PATTERNS) {
    const match = text.match(pattern);
    if (!match?.[1]) continue;
    const raw = match[1];
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    try {
      return parseMonthDay(raw, reference);
    } catch {
      /* try next pattern */
    }
  }
  return null;
}

export type ShareDateResolution = {
  gameDate: string;
  dateSource: "share_text" | "league_game_day";
};

/**
 * Resolve the league game date for a share:
 * 1. Explicit date in the text, if present
 * 2. Otherwise the submission-time league game day (America/Chicago)
 *
 * Never derive the date from a puzzle-number epoch.
 */
export function resolveShareGameDate(input: {
  text: string;
  fallbackDate: string;
  reference?: Date;
}): ShareDateResolution {
  const explicit = extractExplicitShareDate(
    input.text,
    input.reference ?? new Date(`${input.fallbackDate}T18:00:00.000Z`),
  );
  if (explicit) {
    return { gameDate: explicit, dateSource: "share_text" };
  }
  return { gameDate: input.fallbackDate, dateSource: "league_game_day" };
}
