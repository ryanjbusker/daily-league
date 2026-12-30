import { describe, expect, it } from "vitest";
import { canManageLeague } from "@/lib/leagues/service";

describe("game management permissions", () => {
  it("allows owners and admins to manage games", () => {
    expect(canManageLeague("owner")).toBe(true);
    expect(canManageLeague("admin")).toBe(true);
  });

  it("denies ordinary members from managing games", () => {
    expect(canManageLeague("member")).toBe(false);
  });
});
