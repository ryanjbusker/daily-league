import type { IngestParsedItem, ParseFailure } from "@/lib/ingest/types";

/**
 * Human-readable multi-league ingest summary for API clients / share sheets.
 * Partial success (saved in some leagues, duplicate/failed in others) is success
 * with a note — not a bare error.
 *
 * After submitResult, successful items stay status "ready"; duplicates/errors
 * are marked on the item. createdResultIds.length > 0 means at least one save.
 */
export function summarizeMultiLeagueIngest(input: {
  items: IngestParsedItem[];
  failures: ParseFailure[];
  createdResultIds: string[];
}): {
  status: "submitted" | "needs_review";
  errorMessage: string | null;
  alreadySubmitted: boolean;
  savedLeagueNames: string[];
  duplicateLeagueNames: string[];
  failedLeagueNames: string[];
} {
  const savedNames = uniqueNames(
    input.items.filter((item) => item.status === "ready"),
  );
  const duplicateNames = uniqueNames(
    input.items.filter((item) => item.status === "duplicate"),
  );
  const failedNames = uniqueNames(
    input.items.filter((item) => item.status === "error"),
  );

  const anySaved = input.createdResultIds.length > 0;
  const parts: string[] = [];

  if (anySaved && savedNames.length > 0) {
    parts.push(`Saved to ${joinNames(savedNames)}`);
  } else if (anySaved) {
    parts.push("Saved");
  }
  if (duplicateNames.length > 0) {
    parts.push(`Already submitted in ${joinNames(duplicateNames)}`);
  }
  if (failedNames.length > 0) {
    parts.push(`Failed in ${joinNames(failedNames)}`);
  }
  if (
    !anySaved &&
    duplicateNames.length === 0 &&
    failedNames.length === 0 &&
    input.failures.length > 0
  ) {
    parts.push(input.failures[0]?.reason ?? "Nothing parseable as a game result");
  }

  if (anySaved) {
    if (input.failures.length > 0 && failedNames.length === 0) {
      // Parse misses in other leagues (e.g. game not enabled there).
      parts.push(
        input.failures.length === 1
          ? input.failures[0]!.reason
          : `${input.failures.length} parse issues in other leagues`,
      );
    }
    const hasNotes =
      duplicateNames.length > 0 ||
      failedNames.length > 0 ||
      input.failures.length > 0;
    return {
      status: "submitted",
      errorMessage: hasNotes
        ? parts.join(". ")
        : savedNames.length > 0
          ? `Saved to ${joinNames(savedNames)}`
          : null,
      alreadySubmitted: false,
      savedLeagueNames: savedNames,
      duplicateLeagueNames: duplicateNames,
      failedLeagueNames: failedNames,
    };
  }

  if (duplicateNames.length > 0 && failedNames.length === 0) {
    return {
      status: "needs_review",
      errorMessage: `Already submitted in ${joinNames(duplicateNames)}`,
      alreadySubmitted: true,
      savedLeagueNames: [],
      duplicateLeagueNames: duplicateNames,
      failedLeagueNames: [],
    };
  }

  return {
    status: "needs_review",
    errorMessage: parts.join(". ") || "Some items need review",
    alreadySubmitted: false,
    savedLeagueNames: [],
    duplicateLeagueNames: duplicateNames,
    failedLeagueNames: failedNames,
  };
}

function uniqueNames(items: IngestParsedItem[]): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const item of items) {
    const name = item.leagueName?.trim() || item.leagueId || "league";
    if (seen.has(name)) continue;
    seen.add(name);
    names.push(name);
  }
  return names;
}

function joinNames(names: string[]): string {
  if (names.length === 1) return names[0]!;
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}
