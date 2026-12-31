import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ingest/service", () => ({
  ingestMessage: vi.fn(),
}));

import { ingestMessage } from "@/lib/ingest/service";
import { submitWithPersonalToken } from "@/lib/ingest/personal-token-submit";
import type { IngestResult } from "@/lib/ingest/types";

const ingestMessageMock = vi.mocked(ingestMessage);

function submittedResult(
  overrides: Partial<IngestResult> = {},
): IngestResult {
  return {
    ingestMessageId: "im-1",
    status: "submitted",
    items: [
      {
        parsed: {
          gameSlug: "krillion",
          gameDate: "2026-12-30",
          rawScore: 375,
          rawMetadata: {},
          sourceText: "Krillion #146",
          confidence: "high",
        },
        gameId: "g1",
        gameName: "Krillion",
        normalizedScore: 75,
        formulaVersion: 1,
        status: "ready",
      },
    ],
    failures: [],
    createdResultIds: ["r1"],
    ...overrides,
  };
}

describe("submitWithPersonalToken", () => {
  beforeEach(() => {
    ingestMessageMock.mockReset();
  });

  it("requires text when requireText is true", async () => {
    const result = await submitWithPersonalToken({
      userId: "u1",
      channel: "extension",
      requireText: true,
      body: { text: "  ", images: ["data:image/png;base64,x"] },
    });
    expect(result).toEqual({
      ok: false,
      status: 400,
      error: "text is required",
    });
    expect(ingestMessageMock).not.toHaveBeenCalled();
  });

  it("allows image-only when requireText is false", async () => {
    ingestMessageMock.mockResolvedValue(submittedResult());
    const result = await submitWithPersonalToken({
      userId: "u1",
      channel: "ios",
      requireText: false,
      body: { images: ["data:image/png;base64,x"] },
    });
    expect(result.ok).toBe(true);
    expect(ingestMessageMock).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: "ios",
        userId: "u1",
        text: null,
        images: ["data:image/png;base64,x"],
      }),
    );
  });

  it("rejects empty payloads", async () => {
    const result = await submitWithPersonalToken({
      userId: "u1",
      channel: "ios",
      requireText: false,
      body: {},
    });
    expect(result).toEqual({
      ok: false,
      status: 400,
      error: "text or images is required",
    });
  });

  it("marks alreadySubmitted for duplicate-only responses", async () => {
    ingestMessageMock.mockResolvedValue(
      submittedResult({
        status: "needs_review",
        createdResultIds: [],
        errorMessage: "Already submitted in Daily Gamers",
        items: [
          {
            parsed: {
              gameSlug: "krillion",
              gameDate: "2026-12-30",
              rawScore: 375,
              rawMetadata: {},
              sourceText: "Krillion #146",
              confidence: "high",
            },
            gameId: "g1",
            gameName: "Krillion",
            leagueName: "Daily Gamers",
            normalizedScore: 75,
            formulaVersion: 1,
            status: "duplicate",
            error: "Already submitted in Daily Gamers",
          },
        ],
      }),
    );

    const result = await submitWithPersonalToken({
      userId: "u1",
      channel: "ios",
      body: { text: "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟" },
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.result.alreadySubmitted).toBe(true);
      expect(result.result.errorMessage).toBe(
        "Already submitted in Daily Gamers",
      );
      expect(result.result.undoUntil).toBeNull();
    }
  });

  it("treats partial multi-league save as success, not a bare duplicate", async () => {
    ingestMessageMock.mockResolvedValue(
      submittedResult({
        status: "needs_review",
        createdResultIds: ["r-new"],
        errorMessage: "Some items need review",
        items: [
          {
            parsed: {
              gameSlug: "krillion",
              gameDate: "2026-12-30",
              rawScore: 375,
              rawMetadata: {},
              sourceText: "Krillion #146",
              confidence: "high",
            },
            gameId: "g1",
            gameName: "Krillion",
            leagueName: "Daily League",
            normalizedScore: 75,
            formulaVersion: 1,
            status: "ready",
          },
          {
            parsed: {
              gameSlug: "krillion",
              gameDate: "2026-12-30",
              rawScore: 375,
              rawMetadata: {},
              sourceText: "Krillion #146",
              confidence: "high",
            },
            gameId: "g1",
            gameName: "Krillion",
            leagueName: "Daily Gamers",
            normalizedScore: 75,
            formulaVersion: 1,
            status: "duplicate",
            error: "Already submitted in Daily Gamers",
          },
        ],
      }),
    );

    const result = await submitWithPersonalToken({
      userId: "u1",
      channel: "ios",
      body: { text: "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟" },
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.result.alreadySubmitted).toBe(false);
      expect(result.result.status).toBe("submitted");
      expect(result.result.errorMessage).toContain("Saved to Daily League");
      expect(result.result.errorMessage).toContain(
        "Already submitted in Daily Gamers",
      );
      expect(result.result.undoUntil).toBeTruthy();
    }
  });

  it("sets undoUntil when results were created", async () => {
    ingestMessageMock.mockResolvedValue(submittedResult());
    const before = Date.now();
    const result = await submitWithPersonalToken({
      userId: "u1",
      channel: "ios",
      body: { text: "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟" },
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.result.alreadySubmitted).toBe(false);
      expect(result.result.undoUntil).toBeTruthy();
      const until = Date.parse(result.result.undoUntil!);
      expect(until).toBeGreaterThanOrEqual(before + 2 * 60 * 1000 - 50);
    }
  });
});
