import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api-tokens/tokens", () => ({
  authenticateApiToken: vi.fn(),
  READ_OR_INGEST_SCOPES: ["read", "ingest"],
}));

vi.mock("@/lib/db/client", () => ({
  getPool: vi.fn(),
}));

vi.mock("@/lib/leagues/service", () => ({
  LeagueError: class LeagueError extends Error {},
  requireMembership: vi.fn(),
}));

vi.mock("@/lib/results/game-date", () => ({
  leagueGameDate: vi.fn(() => "2026-12-30"),
}));

import { authenticateApiToken } from "@/lib/api-tokens/tokens";
import { getPool } from "@/lib/db/client";
import { LeagueError, requireMembership } from "@/lib/leagues/service";
import { GET } from "./route";

const authenticateApiTokenMock = vi.mocked(authenticateApiToken);
const requireMembershipMock = vi.mocked(requireMembership);
const getPoolMock = vi.mocked(getPool);

describe("GET /api/leagues/[leagueId]/today", () => {
  beforeEach(() => {
    authenticateApiTokenMock.mockReset();
    requireMembershipMock.mockReset();
    getPoolMock.mockReset();
  });

  it("returns 401 without auth", async () => {
    authenticateApiTokenMock.mockResolvedValue(null);
    const res = await GET(
      new Request("http://localhost/api/leagues/l1/today"),
      { params: Promise.resolve({ leagueId: "l1" }) },
    );
    expect(res.status).toBe(401);
    expect(requireMembershipMock).not.toHaveBeenCalled();
  });

  it("returns 403 when membership fails", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    requireMembershipMock.mockRejectedValue(
      new LeagueError("You are not a member of that league"),
    );
    const res = await GET(
      new Request("http://localhost/api/leagues/l1/today", {
        headers: { Authorization: "Bearer dl_test" },
      }),
      { params: Promise.resolve({ leagueId: "l1" }) },
    );
    expect(res.status).toBe(403);
  });

  it("returns today's league submissions for members", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    requireMembershipMock.mockResolvedValue({
      leagueId: "l1",
      userId: "u1",
      role: "member",
      status: "active",
    } as Awaited<ReturnType<typeof requireMembership>>);
    getPoolMock.mockReturnValue({
      query: vi.fn().mockResolvedValue({
        rows: [
          {
            resultId: "r1",
            userId: "u2",
            displayName: "Pat",
            gameName: "Krillion",
            gameSlug: "krillion",
            gameDate: "2026-12-30",
            rawScore: "400",
            normalizedScore: "80",
          },
        ],
      }),
    } as unknown as ReturnType<typeof getPool>);

    const res = await GET(
      new Request("http://localhost/api/leagues/l1/today", {
        headers: { Authorization: "Bearer dl_test" },
      }),
      { params: Promise.resolve({ leagueId: "l1" }) },
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      leagueId: "l1",
      gameDate: "2026-12-30",
      submissions: [
        {
          resultId: "r1",
          userId: "u2",
          displayName: "Pat",
          gameName: "Krillion",
          gameSlug: "krillion",
          gameDate: "2026-12-30",
          rawScore: 400,
          normalizedScore: 80,
        },
      ],
    });
    expect(authenticateApiTokenMock).toHaveBeenCalledWith("Bearer dl_test", [
      "read",
      "ingest",
    ]);
  });
});
