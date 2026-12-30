import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/client", () => ({
  getPool: vi.fn(),
}));

import { getPool } from "@/lib/db/client";
import { hashApiToken } from "@/lib/api-tokens/hash";
import {
  createDeviceConnectCode,
  exchangeDeviceConnectCode,
  hashConnectCode,
  isAllowedAppRedirect,
  mintConnectCodeSecret,
  safeInternalNext,
} from "@/lib/connect/codes";
import { LeagueError } from "@/lib/leagues/service";

const getPoolMock = vi.mocked(getPool);

describe("connect redirect helpers", () => {
  it("allows the iPhone app scheme only", () => {
    expect(isAllowedAppRedirect("dailyleague://auth")).toBe(true);
    expect(isAllowedAppRedirect("dailyleague://auth/")).toBe(true);
    expect(isAllowedAppRedirect("https://evil.example/phish")).toBe(false);
    expect(isAllowedAppRedirect("dailyleague://other")).toBe(false);
  });

  it("accepts internal next paths even with encoded redirect queries", () => {
    expect(
      safeInternalNext(
        "/connect/app?redirect=dailyleague%3A%2F%2Fauth",
      ),
    ).toBe("/connect/app?redirect=dailyleague%3A%2F%2Fauth");
    expect(safeInternalNext("/extension/connect?ext=abc")).toBe(
      "/extension/connect?ext=abc",
    );
    expect(safeInternalNext("https://evil.example")).toBeNull();
    expect(safeInternalNext("//evil.example")).toBeNull();
  });
});

describe("exchangeDeviceConnectCode", () => {
  beforeEach(() => {
    getPoolMock.mockReset();
  });

  function mockClient(handlers: {
    select: {
      id: string;
      userId: string;
      client: string;
      tokenName: string;
      scopes: string[];
      expiresAt: Date;
      consumedAt: Date | null;
    } | null;
    consumeOk?: boolean;
  }) {
    const query = vi.fn(async (sql: string) => {
      if (sql.includes("BEGIN") || sql.includes("COMMIT") || sql.includes("ROLLBACK")) {
        return { rows: [] };
      }
      if (sql.includes("FROM device_connect_codes") && sql.includes("FOR UPDATE")) {
        return { rows: handlers.select ? [handlers.select] : [] };
      }
      if (sql.includes("INSERT INTO api_tokens")) {
        return {
          rows: [{ id: "tok-1", tokenPrefix: "dl_testtoke" }],
        };
      }
      if (sql.includes("UPDATE device_connect_codes")) {
        return {
          rows: handlers.consumeOk === false ? [] : [{ id: handlers.select?.id }],
          rowCount: handlers.consumeOk === false ? 0 : 1,
        };
      }
      return { rows: [] };
    });
    const client = {
      query,
      release: vi.fn(),
    };
    getPoolMock.mockReturnValue({
      connect: vi.fn().mockResolvedValue(client),
      query: vi.fn(),
    } as unknown as ReturnType<typeof getPool>);
    return client;
  }

  it("mints a token owned by the code's user and consumes the code", async () => {
    const code = mintConnectCodeSecret();
    mockClient({
      select: {
        id: "c1",
        userId: "user-42",
        client: "iphone",
        tokenName: "iPhone",
        scopes: ["ingest", "read"],
        expiresAt: new Date(Date.now() + 60_000),
        consumedAt: null,
      },
    });

    const result = await exchangeDeviceConnectCode(code);
    expect(result.userId).toBe("user-42");
    expect(result.client).toBe("iphone");
    expect(result.token.startsWith("dl_")).toBe(true);
    expect(hashApiToken(result.token)).toHaveLength(64);
    expect(hashConnectCode(code)).toHaveLength(64);
  });

  it("rejects expired codes", async () => {
    mockClient({
      select: {
        id: "c1",
        userId: "user-42",
        client: "iphone",
        tokenName: "iPhone",
        scopes: ["ingest", "read"],
        expiresAt: new Date(Date.now() - 1_000),
        consumedAt: null,
      },
    });
    await expect(exchangeDeviceConnectCode("dlc_expired")).rejects.toThrow(
      LeagueError,
    );
    await expect(exchangeDeviceConnectCode("dlc_expired")).rejects.toThrow(
      /expired/i,
    );
  });

  it("rejects already-used codes", async () => {
    mockClient({
      select: {
        id: "c1",
        userId: "user-42",
        client: "iphone",
        tokenName: "iPhone",
        scopes: ["ingest", "read"],
        expiresAt: new Date(Date.now() + 60_000),
        consumedAt: new Date(),
      },
    });
    await expect(exchangeDeviceConnectCode("dlc_used")).rejects.toThrow(
      /already used/i,
    );
  });

  it("rejects unknown codes", async () => {
    mockClient({ select: null });
    await expect(exchangeDeviceConnectCode("dlc_missing")).rejects.toThrow(
      /Invalid or expired/i,
    );
  });

  it("createDeviceConnectCode stores a hash, not the secret", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [] });
    getPoolMock.mockReturnValue({
      query,
    } as unknown as ReturnType<typeof getPool>);

    const { code } = await createDeviceConnectCode({
      userId: "u1",
      client: "iphone",
      redirectUri: "dailyleague://auth",
    });
    expect(code.startsWith("dlc_")).toBe(true);
    expect(query.mock.calls[0][1][0]).toBe(hashConnectCode(code));
    expect(query.mock.calls[0][1][0]).not.toBe(code);
  });
});
