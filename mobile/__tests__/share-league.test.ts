import { describe, expect, it } from "vitest";

import { chooseShareLeagueId } from "../src/lib/share-league";

describe("chooseShareLeagueId", () => {
  const leagues = [{ id: "alpha" }, { id: "zulu" }];

  it("keeps the saved league when the account still belongs to it", () => {
    expect(chooseShareLeagueId(leagues, "zulu")).toBe("zulu");
  });

  it("falls back to the first league when nothing is saved", () => {
    expect(chooseShareLeagueId(leagues, null)).toBe("alpha");
  });

  it("returns null when the account has no leagues", () => {
    expect(chooseShareLeagueId([], "alpha")).toBeNull();
  });
});
