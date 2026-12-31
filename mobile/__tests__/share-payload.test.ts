import { describe, expect, it } from "vitest";

import {
  buildIngestBody,
  extractTokenFromInput,
  isEmptySharePayload,
  outcomeFromIngestResult,
} from "../src/lib/share-payload";
import type { IngestResult } from "../src/lib/types";

describe("buildIngestBody", () => {
  it("joins text and url", () => {
    expect(
      buildIngestBody({ text: "Krillion #1 🦐 400", url: "https://example.com" }),
    ).toEqual({
      text: "Krillion #1 🦐 400\nhttps://example.com",
      images: [],
    });
  });

  it("does not duplicate url already in text", () => {
    expect(
      buildIngestBody({
        text: "see https://example.com",
        url: "https://example.com",
      }),
    ).toEqual({
      text: "see https://example.com",
      images: [],
    });
  });

  it("keeps images and allows image-only payload", () => {
    expect(buildIngestBody({ images: ["data:image/png;base64,abc"] })).toEqual({
      text: null,
      images: ["data:image/png;base64,abc"],
    });
    expect(isEmptySharePayload({ images: ["data:image/png;base64,abc"] })).toBe(
      false,
    );
    expect(isEmptySharePayload({})).toBe(true);
  });
});

describe("extractTokenFromInput", () => {
  it("reads bare tokens", () => {
    expect(extractTokenFromInput("dl_abcdefghijklmnopqrstuvwxyz")).toBe(
      "dl_abcdefghijklmnopqrstuvwxyz",
    );
  });

  it("reads deep link query", () => {
    expect(
      extractTokenFromInput("dailyleague://connect?token=dl_secret_token_1234"),
    ).toBe("dl_secret_token_1234");
  });

  it("reads https profile links", () => {
    expect(
      extractTokenFromInput(
        "https://daily-league.onrender.com/profile?token=dl_from_web_abcdef",
      ),
    ).toBe("dl_from_web_abcdef");
  });

  it("rejects short or spaced input", () => {
    expect(extractTokenFromInput("short")).toBeNull();
    expect(extractTokenFromInput("has spaces in it somehow long enough")).toBeNull();
  });
});

describe("outcomeFromIngestResult", () => {
  const baseItem = {
    parsed: {
      gameSlug: "krillion",
      gameDate: "2026-12-30",
      rawScore: 400,
      rawMetadata: {},
      sourceText: "Krillion #1",
      confidence: "high" as const,
    },
    gameId: "g1",
    gameName: "Krillion",
    normalizedScore: 80,
    formulaVersion: 1,
    status: "ready" as const,
  };

  it("maps submitted results", () => {
    const result: IngestResult = {
      ingestMessageId: "m1",
      status: "submitted",
      items: [baseItem],
      failures: [],
      createdResultIds: ["r1"],
    };
    const outcome = outcomeFromIngestResult(result);
    expect(outcome.kind).toBe("submitted");
    expect(outcome.gameName).toBe("Krillion");
    expect(outcome.rawScore).toBe(400);
    expect(outcome.normalizedScore).toBe(80);
  });

  it("maps duplicates as already submitted", () => {
    const result: IngestResult = {
      ingestMessageId: "m2",
      status: "parsed",
      items: [
        {
          ...baseItem,
          status: "duplicate",
          leagueName: "Daily Gamers",
          error: "Already submitted in Daily Gamers",
        },
      ],
      failures: [],
      createdResultIds: [],
      alreadySubmitted: true,
      duplicateLeagueNames: ["Daily Gamers"],
    };
    const outcome = outcomeFromIngestResult(result);
    expect(outcome.kind).toBe("already_submitted");
    expect(outcome.detail).toBe("Already submitted in Daily Gamers");
  });

  it("maps partial multi-league success as submitted with league names", () => {
    const result: IngestResult = {
      ingestMessageId: "m4",
      status: "needs_review",
      items: [
        {
          ...baseItem,
          leagueName: "Daily League",
          status: "ready",
        },
        {
          ...baseItem,
          leagueName: "Daily Gamers",
          status: "duplicate",
          error: "Already submitted in Daily Gamers",
        },
      ],
      failures: [],
      createdResultIds: ["r-saved"],
      errorMessage:
        "Saved to Daily League. Already submitted in Daily Gamers",
      savedLeagueNames: ["Daily League"],
      duplicateLeagueNames: ["Daily Gamers"],
    };
    const outcome = outcomeFromIngestResult(result);
    expect(outcome.kind).toBe("submitted");
    expect(outcome.detail).toContain("Saved to Daily League");
    expect(outcome.detail).toContain("Already submitted in Daily Gamers");
    expect(outcome.createdResultIds).toEqual(["r-saved"]);
  });

  it("maps parse failures as couldn't read", () => {
    const result: IngestResult = {
      ingestMessageId: "m3",
      status: "error",
      items: [],
      failures: [{ sourceText: "???", reason: "No parser matched" }],
      createdResultIds: [],
      errorMessage: "No parser matched",
    };
    expect(outcomeFromIngestResult(result).kind).toBe("couldnt_read");
  });
});
