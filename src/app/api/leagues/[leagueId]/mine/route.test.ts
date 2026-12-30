import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api-tokens/tokens", () => ({
  authenticateApiToken: vi.fn(),
  READ_OR_INGEST_SCOPES: ["read", "ingest"],
}));

vi.mock("@/lib/results/service", () => ({
  listMySubmissions: vi.fn(),
}));

import { authenticateApiToken } from "@/lib/api-tokens/tokens";
import { LeagueError } from "@/lib/leagues/service";
import { listMySubmissions } from "@/lib/results/service";
import { GET } from "./route";

const authenticateApiTokenMock = vi.mocked(authenticateApiToken);
const listMySubmissionsMock = vi.mocked(listMySubmissions);

describe("GET /api/leagues/[leagueId]/mine", () => {
  beforeEach(() => {
    authenticateApiTokenMock.mockReset();
    listMySubmissionsMock.mockReset();
  });

  it("returns 401 without auth", async () => {
    authenticateApiTokenMock.mockResolvedValue(null);
    const res = await GET(new Request("http://localhost/api/leagues/l1/mine"), {
      params: Promise.resolve({ leagueId: "l1" }),
    });
    expect(res.status).toBe(401);
  });

  it("returns mapped submissions for members", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    listMySubmissionsMock.mockResolvedValue([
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
      new Request("http://localhost/api/leagues/l1/mine", {
        headers: { Authorization: "Bearer dl_test" },
      }),
      { params: Promise.resolve({ leagueId: "l1" }) },
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      leagueId: "l1",
      submissions: [
        {
          resultId: "r1",
          gameName: "Krillion",
          gameSlug: "krillion",
          gameDate: "2026-12-30",
          rawScore: 375,
          normalizedScore: 75,
          formulaVersion: 1,
          status: "active",
        },
      ],
    });
  });

  it("returns 403 for non-members", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    listMySubmissionsMock.mockRejectedValue(
      new LeagueError("You are not a member of that league"),
    );
    const res = await GET(
      new Request("http://localhost/api/leagues/l1/mine", {
        headers: { Authorization: "Bearer dl_test" },
      }),
      { params: Promise.resolve({ leagueId: "l1" }) },
    );
    expect(res.status).toBe(403);
  });
});
