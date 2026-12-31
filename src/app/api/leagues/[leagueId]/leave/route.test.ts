import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api-tokens/tokens", () => ({
  authenticateApiToken: vi.fn(),
  READ_OR_INGEST_SCOPES: ["read", "ingest"],
}));

vi.mock("@/lib/leagues/service", async () => {
  const actual = await vi.importActual<typeof import("@/lib/leagues/service")>(
    "@/lib/leagues/service",
  );
  return {
    ...actual,
    leaveLeague: vi.fn(),
  };
});

import { authenticateApiToken } from "@/lib/api-tokens/tokens";
import { leaveLeague, LeagueError } from "@/lib/leagues/service";
import { POST } from "./route";

const authenticateApiTokenMock = vi.mocked(authenticateApiToken);
const leaveLeagueMock = vi.mocked(leaveLeague);

describe("POST /api/leagues/[leagueId]/leave", () => {
  beforeEach(() => {
    authenticateApiTokenMock.mockReset();
    leaveLeagueMock.mockReset();
  });

  it("returns 401 without a token", async () => {
    authenticateApiTokenMock.mockResolvedValue(null);
    const res = await POST(
      new Request("http://localhost/api/leagues/l1/leave", { method: "POST" }),
      { params: Promise.resolve({ leagueId: "l1" }) },
    );
    expect(res.status).toBe(401);
    expect(leaveLeagueMock).not.toHaveBeenCalled();
  });

  it("leaves the league for ingest/read tokens", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    leaveLeagueMock.mockResolvedValue(undefined);

    const res = await POST(
      new Request("http://localhost/api/leagues/l1/leave", {
        method: "POST",
        headers: { Authorization: "Bearer dl_test" },
      }),
      { params: Promise.resolve({ leagueId: "l1" }) },
    );
    expect(res.status).toBe(200);
    expect(authenticateApiTokenMock).toHaveBeenCalledWith("Bearer dl_test", [
      "read",
      "ingest",
    ]);
    expect(leaveLeagueMock).toHaveBeenCalledWith("u1", "l1");
    await expect(res.json()).resolves.toEqual({ ok: true, leagueId: "l1" });
  });

  it("returns 400 when the last manager tries to leave", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    leaveLeagueMock.mockRejectedValue(
      new LeagueError("Transfer ownership or make someone a manager first"),
    );
    const res = await POST(
      new Request("http://localhost/api/leagues/l1/leave", {
        method: "POST",
        headers: { Authorization: "Bearer dl_test" },
      }),
      { params: Promise.resolve({ leagueId: "l1" }) },
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/manager/i);
  });

  it("returns 403 when not a member", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    leaveLeagueMock.mockRejectedValue(
      new LeagueError("You are not a member of that league"),
    );
    const res = await POST(
      new Request("http://localhost/api/leagues/l1/leave", {
        method: "POST",
        headers: { Authorization: "Bearer dl_test" },
      }),
      { params: Promise.resolve({ leagueId: "l1" }) },
    );
    expect(res.status).toBe(403);
  });
});
