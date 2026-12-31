import { describe, expect, it } from "vitest";

import { summarizeMultiLeagueIngest } from "@/lib/ingest/outcome-summary";
import type { IngestParsedItem } from "@/lib/ingest/types";

function item(
  overrides: Partial<IngestParsedItem> &
    Pick<IngestParsedItem, "status" | "leagueName">,
): IngestParsedItem {
  return {
    parsed: {
      gameSlug: "fermi",
      gameDate: "2026-12-31",
      rawScore: 12,
      rawMetadata: {},
      sourceText: "Fermi #1",
      confidence: "high",
    },
    gameId: "g1",
    gameName: "Fermi",
    leagueId: overrides.leagueName,
    normalizedScore: 80,
    formulaVersion: 1,
    ...overrides,
  };
}

describe("summarizeMultiLeagueIngest", () => {
  it("treats partial save + duplicate as submitted with league names", () => {
    const summary = summarizeMultiLeagueIngest({
      items: [
        item({ status: "ready", leagueName: "Daily League" }),
        item({
          status: "duplicate",
          leagueName: "Daily Gamers",
          error: "Already submitted in Daily Gamers",
        }),
      ],
      failures: [],
      createdResultIds: ["r1"],
    });
    expect(summary.status).toBe("submitted");
    expect(summary.alreadySubmitted).toBe(false);
    expect(summary.errorMessage).toBe(
      "Saved to Daily League. Already submitted in Daily Gamers",
    );
    expect(summary.savedLeagueNames).toEqual(["Daily League"]);
    expect(summary.duplicateLeagueNames).toEqual(["Daily Gamers"]);
  });

  it("reports duplicate-only as already submitted in those leagues", () => {
    const summary = summarizeMultiLeagueIngest({
      items: [
        item({ status: "duplicate", leagueName: "Daily Gamers" }),
        item({ status: "duplicate", leagueName: "Daily League" }),
      ],
      failures: [],
      createdResultIds: [],
    });
    expect(summary.status).toBe("needs_review");
    expect(summary.alreadySubmitted).toBe(true);
    expect(summary.errorMessage).toBe(
      "Already submitted in Daily Gamers and Daily League",
    );
  });

  it("keeps a full multi-league save as submitted", () => {
    const summary = summarizeMultiLeagueIngest({
      items: [
        item({ status: "ready", leagueName: "Daily Gamers" }),
        item({ status: "ready", leagueName: "Daily League" }),
      ],
      failures: [],
      createdResultIds: ["r1", "r2"],
    });
    expect(summary.status).toBe("submitted");
    expect(summary.alreadySubmitted).toBe(false);
    expect(summary.errorMessage).toBe(
      "Saved to Daily Gamers and Daily League",
    );
  });

  it("does not let parse failures in another league hide a save", () => {
    const summary = summarizeMultiLeagueIngest({
      items: [item({ status: "ready", leagueName: "Daily League" })],
      failures: [
        {
          sourceText: "Fermi #1",
          reason: "fermi is not enabled in Daily Gamers",
        },
      ],
      createdResultIds: ["r1"],
    });
    expect(summary.status).toBe("submitted");
    expect(summary.alreadySubmitted).toBe(false);
    expect(summary.errorMessage).toContain("Saved to Daily League");
    expect(summary.errorMessage).toContain("not enabled in Daily Gamers");
  });
});
