import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/connect/codes", () => ({
  exchangeDeviceConnectCode: vi.fn(),
}));

import { exchangeDeviceConnectCode } from "@/lib/connect/codes";
import { LeagueError } from "@/lib/leagues/service";
import { POST } from "./route";

const exchangeMock = vi.mocked(exchangeDeviceConnectCode);

describe("POST /api/connect/exchange", () => {
  beforeEach(() => {
    exchangeMock.mockReset();
  });

  it("returns a token for a valid code", async () => {
    exchangeMock.mockResolvedValue({
      token: "dl_secret",
      tokenId: "t1",
      tokenPrefix: "dl_secretxx",
      userId: "u1",
      client: "iphone",
    });
    const res = await POST(
      new Request("http://localhost/api/connect/exchange", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: "dlc_test" }),
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      token: "dl_secret",
      tokenId: "t1",
      tokenPrefix: "dl_secretxx",
      client: "iphone",
    });
  });

  it("maps used/expired codes to 400", async () => {
    exchangeMock.mockRejectedValue(new LeagueError("Connect code already used"));
    const res = await POST(
      new Request("http://localhost/api/connect/exchange", {
        method: "POST",
        body: JSON.stringify({ code: "dlc_x" }),
      }),
    );
    expect(res.status).toBe(400);
  });
});
