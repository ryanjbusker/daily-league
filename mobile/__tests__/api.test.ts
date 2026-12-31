import { describe, expect, it, vi } from "vitest";

import { ApiError, createApiClient } from "../src/lib/api";
import type { IngestResult, MeResponse } from "../src/lib/types";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("createApiClient", () => {
  it("sends Bearer token to GET /api/me", async () => {
    const fetchImpl = vi.fn(    async (url: string, init?: RequestInit) => {
      expect(url).toBe("https://example.test/api/me");
      expect(new Headers(init?.headers).get("Authorization")).toBe(
        "Bearer dl_test_token_value",
      );
      const me: MeResponse = {
        user: { id: "u1", name: "Gray", email: "gray@example.com" },
        leagues: [{ id: "l1", name: "House League", role: "owner" }],
        today: {
          gameDate: "2026-12-30",
          leagueId: "l1",
          submissions: [],
        },
      };
      return jsonResponse(me);
    });

    const client = createApiClient({
      baseUrl: "https://example.test",
      getToken: async () => "dl_test_token_value",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const me = await client.getMe();
    expect(me.user.email).toBe("gray@example.com");
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it("posts ingest body to /api/ingest/ios", async () => {
    const ingest: IngestResult = {
      ingestMessageId: "im1",
      status: "submitted",
      items: [],
      failures: [],
      createdResultIds: ["r1"],
    };
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe("https://example.test/api/ingest/ios");
      expect(init?.method).toBe("POST");
      expect(JSON.parse(String(init?.body))).toEqual({
        text: "Krillion #1 🦐 400",
        previewOnly: false,
      });
      return jsonResponse(ingest);
    });

    const client = createApiClient({
      baseUrl: "https://example.test",
      getToken: async () => "dl_test_token_value",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    const result = await client.ingestIos({ text: "Krillion #1 🦐 400" });
    expect(result.createdResultIds).toEqual(["r1"]);
  });

  it("maps 401 submitShare to not_connected", async () => {
    const client = createApiClient({
      baseUrl: "https://example.test",
      getToken: async () => null,
      fetchImpl: (async () => jsonResponse({}, 401)) as unknown as typeof fetch,
    });
    const outcome = await client.submitShare({ text: "Krillion #1 🦐 400" });
    expect(outcome.kind).toBe("not_connected");
  });

  it("throws ApiError on non-OK with error field", async () => {
    const client = createApiClient({
      baseUrl: "https://example.test",
      getToken: async () => "tok",
      fetchImpl: (async () =>
        jsonResponse({ error: "Unauthorized" }, 401)) as unknown as typeof fetch,
    });
    await expect(client.getMe()).rejects.toBeInstanceOf(ApiError);
  });

  it("posts each resultId to /api/ingest/ios/undo", async () => {
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe("https://example.test/api/ingest/ios/undo");
      expect(init?.method).toBe("POST");
      expect(JSON.parse(String(init?.body))).toEqual({ resultId: "r1" });
      return jsonResponse({
        voided: true,
        gameName: "Krillion",
        gameDate: "2026-12-30",
      });
    });

    const client = createApiClient({
      baseUrl: "https://example.test",
      getToken: async () => "tok",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(await client.undoResults(["r1"])).toBe(true);
  });

  it("returns false from undoResults on 404", async () => {
    const client = createApiClient({
      baseUrl: "https://example.test",
      getToken: async () => "tok",
      fetchImpl: (async () =>
        new Response("missing", { status: 404 })) as unknown as typeof fetch,
    });
    expect(await client.undoResults(["r1"])).toBe(false);
  });

  it("loads leaderboard with range and gameId query", async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      expect(url).toBe(
        "https://example.test/api/leagues/l1/leaderboard?range=week&gameId=g1",
      );
      return jsonResponse({
        rows: [],
        games: [],
        range: "week",
        startDate: "2026-12-24",
        endDate: "2026-12-30",
      });
    });
    const client = createApiClient({
      baseUrl: "https://example.test",
      getToken: async () => "tok",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const board = await client.getLeaderboard("l1", {
      range: "week",
      gameId: "g1",
    });
    expect(board.range).toBe("week");
  });

  it("loads league members", async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      expect(url).toBe("https://example.test/api/leagues/l1/members");
      return jsonResponse({
        league: {
          id: "l1",
          name: "Friday",
          role: "member",
          inviteCode: null,
        },
        members: [],
      });
    });
    const client = createApiClient({
      baseUrl: "https://example.test",
      getToken: async () => "tok",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const body = await client.getLeagueMembers("l1");
    expect(body.league.name).toBe("Friday");
  });

  it("posts leave league", async () => {
    const fetchImpl = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toBe("https://example.test/api/leagues/l1/leave");
      expect(init?.method).toBe("POST");
      return jsonResponse({ ok: true, leagueId: "l1" });
    });
    const client = createApiClient({
      baseUrl: "https://example.test",
      getToken: async () => "tok",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    await expect(client.leaveLeague("l1")).resolves.toEqual({
      ok: true,
      leagueId: "l1",
    });
  });
});
