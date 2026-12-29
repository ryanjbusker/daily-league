import { describe, expect, it } from "vitest";
import { canViewLeague } from "./access";

describe("canViewLeague", () => {
  const membership = {
    userId: "user-1",
    leagueId: "league-1",
    status: "active" as const,
  };

  it("allows an active member of that league", () => {
    expect(canViewLeague(membership, "user-1", "league-1")).toBe(true);
  });

  it("denies a different user, a different league, and inactive membership", () => {
    expect(canViewLeague(membership, "user-2", "league-1")).toBe(false);
    expect(canViewLeague(membership, "user-1", "league-2")).toBe(false);
    expect(
      canViewLeague({ ...membership, status: "left" }, "user-1", "league-1"),
    ).toBe(false);
    expect(canViewLeague(null, "user-1", "league-1")).toBe(false);
  });
});
