import { describe, expect, it } from "vitest";

import {
  parseLeaderboardRange,
  resolveLeaderboardWindow,
} from "@/lib/leaderboard/range";
import { LeagueError } from "@/lib/leagues/service";

describe("resolveLeaderboardWindow", () => {
  it("uses today for day range", () => {
    expect(
      resolveLeaderboardWindow({
        range: "day",
        leagueCreatedAt: new Date("2026-01-01T12:00:00Z"),
        today: "2026-12-30",
      }),
    ).toEqual({ startDate: "2026-12-30", endDate: "2026-12-30" });
  });

  it("uses rolling 7 calendar days for week, clamped to league start", () => {
    expect(
      resolveLeaderboardWindow({
        range: "week",
        leagueCreatedAt: new Date("2026-12-28T12:00:00Z"),
        today: "2026-12-30",
      }),
    ).toEqual({ startDate: "2026-12-28", endDate: "2026-12-30" });

    expect(
      resolveLeaderboardWindow({
        range: "week",
        leagueCreatedAt: new Date("2026-01-01T12:00:00Z"),
        today: "2026-12-30",
      }),
    ).toEqual({ startDate: "2026-12-24", endDate: "2026-12-30" });
  });

  it("uses league creation for all-time", () => {
    expect(
      resolveLeaderboardWindow({
        range: "all",
        leagueCreatedAt: new Date("2026-07-16T12:00:00Z"),
        today: "2026-12-30",
      }),
    ).toEqual({ startDate: "2026-07-16", endDate: "2026-12-30" });
  });
});

describe("parseLeaderboardRange", () => {
  it("defaults to all", () => {
    expect(parseLeaderboardRange(null)).toBe("all");
    expect(parseLeaderboardRange("")).toBe("all");
  });

  it("rejects unknown ranges", () => {
    expect(() => parseLeaderboardRange("month")).toThrow(LeagueError);
  });
});
