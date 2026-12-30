import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api-tokens/tokens", () => ({
  authenticateApiToken: vi.fn(),
}));

vi.mock("@/lib/ingest/personal-token-submit", () => ({
  submitWithPersonalToken: vi.fn(),
}));

import { authenticateApiToken } from "@/lib/api-tokens/tokens";
import { submitWithPersonalToken } from "@/lib/ingest/personal-token-submit";
import { POST } from "./route";

const authenticateApiTokenMock = vi.mocked(authenticateApiToken);
const submitWithPersonalTokenMock = vi.mocked(submitWithPersonalToken);

function jsonRequest(
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request("http://localhost/api/ingest/ios", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("POST /api/ingest/ios", () => {
  beforeEach(() => {
    authenticateApiTokenMock.mockReset();
    submitWithPersonalTokenMock.mockReset();
  });

  it("returns 401 without a bearer token", async () => {
    authenticateApiTokenMock.mockResolvedValue(null);
    const res = await POST(jsonRequest({ text: "Krillion #1 🦐 400" }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Unauthorized" });
    expect(submitWithPersonalTokenMock).not.toHaveBeenCalled();
  });

  it("requires ingest-scoped auth (authenticateApiToken default scope)", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    submitWithPersonalTokenMock.mockResolvedValue({
      ok: true,
      result: {
        ingestMessageId: "im1",
        status: "submitted",
        items: [],
        failures: [],
        createdResultIds: ["r1"],
        alreadySubmitted: false,
        undoUntil: new Date().toISOString(),
      },
    });

    const res = await POST(
      jsonRequest(
        { text: "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟" },
        { Authorization: "Bearer dl_test" },
      ),
    );
    expect(res.status).toBe(200);
    expect(authenticateApiTokenMock).toHaveBeenCalledWith("Bearer dl_test");
    expect(submitWithPersonalTokenMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "u1",
        channel: "ios",
        requireText: false,
      }),
    );
  });

  it("propagates validation errors from the submit helper", async () => {
    authenticateApiTokenMock.mockResolvedValue({
      userId: "u1",
      tokenId: "t1",
    });
    submitWithPersonalTokenMock.mockResolvedValue({
      ok: false,
      status: 400,
      error: "text or images is required",
    });

    const res = await POST(jsonRequest({}));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "text or images is required",
    });
  });
});
