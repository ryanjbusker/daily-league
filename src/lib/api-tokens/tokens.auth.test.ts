import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db/client", () => ({
  getPool: vi.fn(),
}));

import { getPool } from "@/lib/db/client";
import {
  authenticateApiToken,
  INGEST_SCOPE,
  READ_OR_INGEST_SCOPES,
  READ_SCOPE,
} from "@/lib/api-tokens/tokens";
import { hashApiToken } from "@/lib/api-tokens/hash";

const getPoolMock = vi.mocked(getPool);

describe("authenticateApiToken scopes", () => {
  beforeEach(() => {
    getPoolMock.mockReset();
  });

  function mockTokenRow(scopes: string[]) {
    const query = vi
      .fn()
      .mockResolvedValueOnce({
        rows: [{ id: "t1", userId: "u1", scopes }],
      })
      .mockResolvedValue({ rows: [] });
    getPoolMock.mockReturnValue({ query } as unknown as ReturnType<typeof getPool>);
    return query;
  }

  it("accepts ingest tokens when read-or-ingest scopes are required", async () => {
    const token = "dl_ingesttokenvalue1234567890";
    mockTokenRow([INGEST_SCOPE]);
    const auth = await authenticateApiToken(
      `Bearer ${token}`,
      READ_OR_INGEST_SCOPES,
    );
    expect(auth).toEqual({ userId: "u1", tokenId: "t1" });
    const query = getPoolMock.mock.results[0]?.value.query as ReturnType<
      typeof vi.fn
    >;
    expect(query.mock.calls[0][1]).toEqual([hashApiToken(token)]);
  });

  it("accepts read-scoped tokens for read-or-ingest", async () => {
    mockTokenRow([READ_SCOPE]);
    expect(
      await authenticateApiToken(
        "Bearer dl_readtokenvalue123456789012",
        READ_OR_INGEST_SCOPES,
      ),
    ).toEqual({ userId: "u1", tokenId: "t1" });
  });

  it("rejects ingest tokens when only read is required", async () => {
    mockTokenRow([INGEST_SCOPE]);
    expect(
      await authenticateApiToken(
        "Bearer dl_ingesttokenvalue1234567890",
        READ_SCOPE,
      ),
    ).toBeNull();
  });

  it("rejects when no scopes match", async () => {
    mockTokenRow([]);
    expect(
      await authenticateApiToken(
        "Bearer dl_emptyscopestoken1234567890",
        READ_OR_INGEST_SCOPES,
      ),
    ).toBeNull();
  });
});
