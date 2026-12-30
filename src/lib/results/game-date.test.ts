import { describe, expect, it } from "vitest";
import { GAME_TIME_ZONE, leagueGameDate } from "./game-date";

describe("leagueGameDate", () => {
  it("uses Central Time", () => {
    expect(GAME_TIME_ZONE).toBe("America/Chicago");
  });

  it("keeps a late Central evening on the same calendar date", () => {
    // 11:30 PM Central on 29 December 2026 is 05:30 UTC on 30 December.
    expect(leagueGameDate(new Date("2026-12-30T05:30:00.000Z"))).toBe("2026-12-29");
  });

  it("rolls to the next date at Central midnight", () => {
    // 12:30 AM Central on 30 December 2026 is 06:30 UTC.
    expect(leagueGameDate(new Date("2026-12-30T06:30:00.000Z"))).toBe("2026-12-30");
  });
});
