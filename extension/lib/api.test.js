import { describe, expect, it } from "vitest";
import { summarizeIngestResponse } from "./api.js";

describe("summarizeIngestResponse", () => {
  it("marks duplicates with league names", () => {
    expect(
      summarizeIngestResponse({
        alreadySubmitted: true,
        duplicateLeagueNames: ["Daily Gamers"],
        items: [
          {
            status: "duplicate",
            gameName: "Krillion",
            leagueName: "Daily Gamers",
            parsed: { rawScore: 1 },
          },
        ],
        createdResultIds: [],
      }),
    ).toMatchObject({
      kind: "duplicate",
      message: "Already submitted in Daily Gamers",
    });
  });

  it("summarizes a submitted score", () => {
    const summary = summarizeIngestResponse({
      items: [
        {
          status: "ready",
          gameName: "Krillion",
          leagueName: "Daily League",
          normalizedScore: 88.5,
          parsed: { rawScore: 375 },
        },
      ],
      savedLeagueNames: ["Daily League"],
      createdResultIds: ["abc"],
    });
    expect(summary.kind).toBe("submitted");
    expect(summary.message).toContain("Krillion");
    expect(summary.message).toContain("375");
    expect(summary.message).toContain("Saved to Daily League");
    expect(summary.resultIds).toEqual(["abc"]);
  });

  it("keeps partial multi-league success as submitted", () => {
    const summary = summarizeIngestResponse({
      alreadySubmitted: false,
      savedLeagueNames: ["Daily League"],
      duplicateLeagueNames: ["Daily Gamers"],
      items: [
        {
          status: "ready",
          gameName: "Krillion",
          leagueName: "Daily League",
          normalizedScore: 88.5,
          parsed: { rawScore: 375 },
        },
        {
          status: "duplicate",
          gameName: "Krillion",
          leagueName: "Daily Gamers",
          parsed: { rawScore: 375 },
        },
      ],
      createdResultIds: ["abc"],
    });
    expect(summary.kind).toBe("submitted");
    expect(summary.message).toContain("Saved to Daily League");
    expect(summary.message).toContain("Already submitted in Daily Gamers");
  });
});
