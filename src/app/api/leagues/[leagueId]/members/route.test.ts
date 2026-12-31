import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api-tokens/tokens", () => ({
  authenticateApiToken: vi.fn(),
  READ_OR_INGEST_SCOPES: ["read", "ingest"],
}));

vi.mock("@/lib/leaderboard/service", () => ({
  leagueMembersWithParticipation: vi.fn(),
}));

vi.mock("@/lib/leagues/service", async () => {
  const actual = await vi.importActual<typeof import("@/lib/leagues/service")>(
    "@/lib/leagues/service",
  );
  return {
    ...actual,
    getLeague: vi.fn(),
  };
});

import { authenticateApiToken } from "@/lib/api-tokens/tokens";
import { leagueMembersWithParticipation } from "@/lib/leaderboard/service";
import { getLeague, LeagueError } from "@/lib/leagues/service";
import { GET } from "./route";

const authenticateApiTokenMock = vi.mocked(authenticateApiToken);
const getLeagueMock = vi.mocked(getLeague);
const membersMock = vi.mocked(leagueMembersWithParticipation);

describe("GET /api/leagues/[leagueId]/members", () => {
  beforeEach(() => {
    authenticateApiTokenMock.mockReset();
    getLeagueMock.mockReset();
    membersMock.mockReset();
  });

  it("returns 401 without a token", async () => {
    authenticateApiTokenMock.mockResolvedValue(null);
    const res = await GET(
      new Request("http://localhost/api/leagues/l1/members"),
      { params: Promise.resolve({ leagueId: "l1" }) },
    );
    expect(res.status).toBe(401);
    expect(membersMock).not.toHaveBeenCalled();
  });

  it("returns members and invite code for owners", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    getLeagueMock.mockResolvedValue({
      id: "l1",
      name: "Friday",
      ownerUserId: "u1",
      inviteCode: "ABC123",
      role: "owner",
      createdAt: "2026-01-01",
    });
    membersMock.mockResolvedValue([
      {
        userId: "u1",
        displayName: "Owner",
        username: "owner",
        avatarUrl: null,
        role: "owner",
        joinedAt: "2026-01-01T00:00:00.000Z",
        participation: 1,
        eligible: true,
        submitted: 4,
        expected: 4,
      },
    ]);

    const res = await GET(
      new Request("http://localhost/api/leagues/l1/members", {
        headers: { Authorization: "Bearer dl_test" },
      }),
      { params: Promise.resolve({ leagueId: "l1" }) },
    );
    expect(res.status).toBe(200);
    expect(authenticateApiTokenMock).toHaveBeenCalledWith("Bearer dl_test", [
      "read",
      "ingest",
    ]);
    const body = await res.json();
    expect(body.league).toEqual({
      id: "l1",
      name: "Friday",
      role: "owner",
      inviteCode: "ABC123",
    });
    expect(body.members).toHaveLength(1);
    expect(body.members[0].participation).toBe(1);
    expect(body.members[0].eligible).toBe(true);
  });

  it("hides invite code for regular members", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u2",
      tokenId: "t2",
    });
    getLeagueMock.mockResolvedValue({
      id: "l1",
      name: "Friday",
      ownerUserId: "u1",
      inviteCode: "ABC123",
      role: "member",
      createdAt: "2026-01-01",
    });
    membersMock.mockResolvedValue([]);

    const res = await GET(
      new Request("http://localhost/api/leagues/l1/members", {
        headers: { Authorization: "Bearer dl_test" },
      }),
      { params: Promise.resolve({ leagueId: "l1" }) },
    );
    const body = await res.json();
    expect(body.league.inviteCode).toBeNull();
  });

  it("returns 403 when not a league member", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    getLeagueMock.mockRejectedValue(
      new LeagueError("You are not a member of that league"),
    );
    const res = await GET(
      new Request("http://localhost/api/leagues/l1/members", {
        headers: { Authorization: "Bearer dl_test" },
      }),
      { params: Promise.resolve({ leagueId: "l1" }) },
    );
    expect(res.status).toBe(403);
  });
});
