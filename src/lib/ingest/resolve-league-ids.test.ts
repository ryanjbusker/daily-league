import { describe, expect, it } from "vitest";

import { parseLeagueIdsInput } from "@/lib/ingest/league-ids";
import { pickSelectedLeagueId } from "@/lib/selected-league-client";

describe("parseLeagueIdsInput", () => {
  it("treats missing or empty as all-leagues (null)", () => {
    expect(parseLeagueIdsInput(undefined)).toBeNull();
    expect(parseLeagueIdsInput(null)).toBeNull();
    expect(parseLeagueIdsInput([])).toBeNull();
    expect(parseLeagueIdsInput("")).toBeNull();
  });

  it("dedupes and trims ids", () => {
    expect(parseLeagueIdsInput([" a ", "b", "a"])).toEqual(["a", "b"]);
    expect(parseLeagueIdsInput("a, b  a")).toEqual(["a", "b"]);
  });
});

describe("pickSelectedLeagueId", () => {
  const leagues = [{ id: "l1" }, { id: "l2" }];

  it("keeps a remembered league when still a member", () => {
    expect(pickSelectedLeagueId(leagues, "l2")).toBe("l2");
  });

  it("falls back to the first league when the preferred id is gone", () => {
    expect(pickSelectedLeagueId(leagues, "gone")).toBe("l1");
    expect(pickSelectedLeagueId(leagues, null)).toBe("l1");
    expect(pickSelectedLeagueId([], "l1")).toBeNull();
  });
});
