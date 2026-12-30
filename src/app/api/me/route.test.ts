import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api-tokens/tokens", () => ({
  authenticateApiToken: vi.fn(),
  READ_OR_INGEST_SCOPES: ["read", "ingest"],
}));

vi.mock("@/lib/db/client", () => ({
  getPool: vi.fn(),
}));

vi.mock("@/lib/leagues/service", () => ({
  listLeagues: vi.fn(),
}));

vi.mock("@/lib/results/game-date", () => ({
  leagueGameDate: vi.fn(() => "2026-12-30"),
}));

vi.mock("@/lib/results/service", () => ({
  listMySubmissionsForDate: vi.fn(),
}));

import { authenticateApiToken } from "@/lib/api-tokens/tokens";
import { getPool } from "@/lib/db/client";
import { listLeagues } from "@/lib/leagues/service";
import { listMySubmissionsForDate } from "@/lib/results/service";
import { GET } from "./route";

const authenticateApiTokenMock = vi.mocked(authenticateApiToken);
const listLeaguesMock = vi.mocked(listLeagues);
const listMySubmissionsForDateMock = vi.mocked(listMySubmissionsForDate);
const getPoolMock = vi.mocked(getPool);

describe("GET /api/me", () => {
  beforeEach(() => {
    authenticateApiTokenMock.mockReset();
    listLeaguesMock.mockReset();
    listMySubmissionsForDateMock.mockReset();
    getPoolMock.mockReset();
  });

  it("returns 401 without a bearer token", async () => {
    authenticateApiTokenMock.mockResolvedValue(null);
    const res = await GET(new Request("http://localhost/api/me"));
    expect(res.status).toBe(401);
  });

  it("returns profile, leagues, and today's submissions", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    getPoolMock.mockReturnValue({
      query: vi.fn().mockResolvedValue({
        rows: [{ id: "u1", name: "Gray", email: "gray@example.com" }],
      }),
    } as unknown as ReturnType<typeof getPool>);
    listLeaguesMock.mockResolvedValue([
      {
        id: "l1",
        name: "House",
        ownerUserId: "u1",
        inviteCode: "abc",
        role: "owner",
        createdAt: "2026-12-01T00:00:00.000Z",
      },
    ]);
    listMySubmissionsForDateMock.mockResolvedValue([
      {
        id: "r1",
        gameName: "Krillion",
        gameSlug: "krillion",
        gameDate: "2026-12-30",
        rawScore: "375",
        normalizedScore: "75",
        formulaVersion: 1,
        status: "active",
      },
    ]);

    const res = await GET(
      new Request("http://localhost/api/me", {
        headers: { Authorization: "Bearer dl_test" },
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      user: { id: "u1", name: "Gray", email: "gray@example.com" },
      leagues: [{ id: "l1", name: "House", role: "owner" }],
      today: {
        gameDate: "2026-12-30",
        leagueId: "l1",
        submissions: [
          {
            resultId: "r1",
            gameName: "Krillion",
            gameSlug: "krillion",
            gameDate: "2026-12-30",
            rawScore: 375,
            normalizedScore: 75,
            status: "active",
          },
        ],
      },
    });
    expect(authenticateApiTokenMock).toHaveBeenCalledWith("Bearer dl_test", [
      "read",
      "ingest",
    ]);
  });
});
