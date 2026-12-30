import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api-tokens/tokens", () => ({
  authenticateApiToken: vi.fn(),
  READ_OR_INGEST_SCOPES: ["read", "ingest"],
}));

vi.mock("@/lib/leaderboard/service", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/leaderboard/service")
  >("@/lib/leaderboard/service");
  return {
    ...actual,
    leagueLeaderboard: vi.fn(),
  };
});

import { authenticateApiToken } from "@/lib/api-tokens/tokens";
import { leagueLeaderboard } from "@/lib/leaderboard/service";
import { LeagueError } from "@/lib/leagues/service";
import { GET } from "./route";

const authenticateApiTokenMock = vi.mocked(authenticateApiToken);
const leagueLeaderboardMock = vi.mocked(leagueLeaderboard);

describe("GET /api/leagues/[leagueId]/leaderboard", () => {
  beforeEach(() => {
    authenticateApiTokenMock.mockReset();
    leagueLeaderboardMock.mockReset();
  });

  it("returns 401 without a token", async () => {
    authenticateApiTokenMock.mockResolvedValue(null);
    const res = await GET(
      new Request("http://localhost/api/leagues/l1/leaderboard"),
      { params: Promise.resolve({ leagueId: "l1" }) },
    );
    expect(res.status).toBe(401);
    expect(leagueLeaderboardMock).not.toHaveBeenCalled();
  });

  it("accepts ingest-scoped tokens for reads", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    leagueLeaderboardMock.mockResolvedValue({
      rows: [],
      games: [],
      range: "week",
      startDate: "2026-12-24",
      endDate: "2026-12-30",
    });

    const res = await GET(
      new Request(
        "http://localhost/api/leagues/l1/leaderboard?range=week&gameId=g1",
        { headers: { Authorization: "Bearer dl_test" } },
      ),
      { params: Promise.resolve({ leagueId: "l1" }) },
    );
    expect(res.status).toBe(200);
    expect(authenticateApiTokenMock).toHaveBeenCalledWith("Bearer dl_test", [
      "read",
      "ingest",
    ]);
    expect(leagueLeaderboardMock).toHaveBeenCalledWith("u1", "l1", {
      range: "week",
      gameId: "g1",
    });
  });

  it("returns 403 when not a league member", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    leagueLeaderboardMock.mockRejectedValue(
      new LeagueError("You are not a member of that league"),
    );
    const res = await GET(
      new Request("http://localhost/api/leagues/l1/leaderboard", {
        headers: { Authorization: "Bearer dl_test" },
      }),
      { params: Promise.resolve({ leagueId: "l1" }) },
    );
    expect(res.status).toBe(403);
  });
});
