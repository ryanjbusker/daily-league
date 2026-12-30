import { describe, expect, it } from "vitest";
import { summarizeIngestResponse } from "./api.js";

describe("summarizeIngestResponse", () => {
  it("marks duplicates", () => {
    expect(
      summarizeIngestResponse({
        alreadySubmitted: true,
        items: [{ status: "duplicate", gameName: "Krillion", parsed: { rawScore: 1 } }],
        createdResultIds: [],
      }),
    ).toMatchObject({ kind: "duplicate", message: "Already submitted" });
  });

  it("summarizes a submitted score", () => {
    const summary = summarizeIngestResponse({
      items: [
        {
          status: "ready",
          gameName: "Krillion",
          normalizedScore: 88.5,
          parsed: { rawScore: 375 },
        },
      ],
      createdResultIds: ["abc"],
    });
    expect(summary.kind).toBe("submitted");
    expect(summary.message).toContain("Krillion");
    expect(summary.message).toContain("375");
    expect(summary.resultIds).toEqual(["abc"]);
  });
});
