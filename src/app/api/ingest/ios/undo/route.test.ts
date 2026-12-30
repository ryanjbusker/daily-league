import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api-tokens/tokens", () => ({
  authenticateApiToken: vi.fn(),
}));

vi.mock("@/lib/results/service", () => ({
  undoOwnResult: vi.fn(),
}));

vi.mock("@/lib/leagues/service", () => ({
  LeagueError: class LeagueError extends Error {
    constructor(message: string) {
      super(message);
      this.name = "LeagueError";
    }
  },
}));

import { authenticateApiToken } from "@/lib/api-tokens/tokens";
import { LeagueError } from "@/lib/leagues/service";
import { undoOwnResult } from "@/lib/results/service";
import { POST } from "./route";

const authenticateApiTokenMock = vi.mocked(authenticateApiToken);
const undoOwnResultMock = vi.mocked(undoOwnResult);

function jsonRequest(
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request("http://localhost/api/ingest/ios/undo", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("POST /api/ingest/ios/undo", () => {
  beforeEach(() => {
    authenticateApiTokenMock.mockReset();
    undoOwnResultMock.mockReset();
  });

  it("returns 401 without auth", async () => {
    authenticateApiTokenMock.mockResolvedValue(null);
    const res = await POST(jsonRequest({ resultId: "r1" }));
    expect(res.status).toBe(401);
    expect(undoOwnResultMock).not.toHaveBeenCalled();
  });

  it("requires resultId", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    const res = await POST(
      jsonRequest({}, { Authorization: "Bearer dl_test" }),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "resultId is required" });
  });

  it("voids via undoOwnResult for the authenticated user", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    undoOwnResultMock.mockResolvedValue({
      voided: true,
      gameName: "Krillion",
      gameDate: "2026-12-30",
    });

    const res = await POST(
      jsonRequest(
        { resultId: "r1" },
        { Authorization: "Bearer dl_test" },
      ),
    );
    expect(res.status).toBe(200);
    expect(undoOwnResultMock).toHaveBeenCalledWith({
      userId: "u1",
      resultId: "r1",
    });
    expect(await res.json()).toEqual({
      voided: true,
      gameName: "Krillion",
      gameDate: "2026-12-30",
    });
  });

  it("maps LeagueError to 400", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    undoOwnResultMock.mockRejectedValue(
      new LeagueError("Undo window expired (2 minutes)"),
    );

    const res = await POST(
      jsonRequest(
        { resultId: "r1" },
        { Authorization: "Bearer dl_test" },
      ),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "Undo window expired (2 minutes)",
    });
  });
});
