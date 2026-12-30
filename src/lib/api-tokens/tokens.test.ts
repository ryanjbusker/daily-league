import { describe, expect, it } from "vitest";
import {
  hashApiToken,
  mintApiTokenSecret,
  tokenPrefixOf,
} from "@/lib/api-tokens/hash";

describe("api token helpers", () => {
  it("mints opaque dl_ secrets", () => {
    const token = mintApiTokenSecret();
    expect(token.startsWith("dl_")).toBe(true);
    expect(token.length).toBeGreaterThan(20);
  });

  it("hashes deterministically and prefixes for display", () => {
    const token = "dl_testtokenvalue1234567890ab";
    expect(hashApiToken(token)).toBe(hashApiToken(token));
    expect(hashApiToken(token)).not.toBe(hashApiToken(`${token}x`));
    expect(tokenPrefixOf(token)).toBe("dl_testtoke");
  });
});
