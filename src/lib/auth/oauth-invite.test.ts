import { beforeEach, describe, expect, it, vi } from "vitest";

const assertSignupAllowed = vi.fn();

vi.mock("@/lib/auth/invite", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/invite")>(
    "@/lib/auth/invite",
  );
  return {
    ...actual,
    assertSignupAllowed: (...args: unknown[]) => assertSignupAllowed(...args),
  };
});

vi.mock("@/lib/db/client", () => ({
  getPool: () => ({
    query: queryMock,
  }),
}));

const queryMock = vi.fn();

import { SignupError } from "@/lib/auth/invite";
import {
  assertInviteReadyForOAuthSignUp,
  assertOAuthNewUserAllowed,
  inviteCodeFromRequest,
  readOAuthInviteCode,
} from "./oauth-invite";

describe("readOAuthInviteCode", () => {
  it("reads a trimmed invite from serverContext only", () => {
    expect(readOAuthInviteCode(undefined)).toBeNull();
    expect(readOAuthInviteCode({})).toBeNull();
    expect(readOAuthInviteCode({ inviteCode: "  " })).toBeNull();
    expect(readOAuthInviteCode({ inviteCode: 12 })).toBeNull();
    expect(readOAuthInviteCode({ inviteCode: " ABC123 " })).toBe("ABC123");
  });
});

describe("inviteCodeFromRequest", () => {
  it("prefers the invite header, then additionalData", () => {
    expect(
      inviteCodeFromRequest({
        header: " from-header ",
        additionalData: { inviteCode: "from-body" },
      }),
    ).toBe("from-header");
    expect(
      inviteCodeFromRequest({
        header: null,
        additionalData: { inviteCode: " from-body " },
      }),
    ).toBe("from-body");
    expect(inviteCodeFromRequest({ header: "", additionalData: {} })).toBeNull();
  });
});

describe("assertOAuthNewUserAllowed", () => {
  beforeEach(() => {
    assertSignupAllowed.mockReset();
    assertSignupAllowed.mockResolvedValue({ bootstrap: true, leagueId: null });
  });

  it("rejects unverified Google emails before invite checks", async () => {
    await expect(
      assertOAuthNewUserAllowed("gray@example.test", false, null),
    ).rejects.toBeInstanceOf(SignupError);
    expect(assertSignupAllowed).not.toHaveBeenCalled();
  });

  it("applies invite/owner rules for verified Google emails", async () => {
    await assertOAuthNewUserAllowed("gray@example.test", true, "INVITE");
    expect(assertSignupAllowed).toHaveBeenCalledWith(
      "gray@example.test",
      "INVITE",
    );
  });

  it("propagates invite/owner SignupError from assertSignupAllowed", async () => {
    assertSignupAllowed.mockRejectedValue(
      new SignupError("The first account must use the configured owner email"),
    );
    await expect(
      assertOAuthNewUserAllowed("other@example.test", true, null),
    ).rejects.toThrow(/owner email/i);
  });
});

describe("assertInviteReadyForOAuthSignUp", () => {
  beforeEach(() => {
    queryMock.mockReset();
  });

  it("allows a blank invite while no leagues exist (owner bootstrap)", async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ count: "0" }] });
    await expect(assertInviteReadyForOAuthSignUp(null)).resolves.toBeUndefined();
    expect(queryMock).toHaveBeenCalledTimes(1);
  });

  it("requires a valid invite once a league exists", async () => {
    queryMock.mockResolvedValueOnce({ rows: [{ count: "1" }] });
    await expect(assertInviteReadyForOAuthSignUp(null)).rejects.toThrow(
      /invite code is required/i,
    );

    queryMock
      .mockResolvedValueOnce({ rows: [{ count: "1" }] })
      .mockResolvedValueOnce({ rows: [] });
    await expect(assertInviteReadyForOAuthSignUp("bad-code")).rejects.toThrow(
      /not valid/i,
    );

    queryMock
      .mockResolvedValueOnce({ rows: [{ count: "1" }] })
      .mockResolvedValueOnce({ rows: [{ id: "league-1" }] });
    await expect(
      assertInviteReadyForOAuthSignUp("good-code"),
    ).resolves.toBeUndefined();
  });
});
