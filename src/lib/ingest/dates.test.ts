import { describe, expect, it } from "vitest";

import {
  extractExplicitShareDate,
  parseMonthDay,
  resolveShareGameDate,
} from "@/lib/ingest/dates";

describe("parseMonthDay", () => {
  it("accepts ordinal suffixes used on fermi.gg", () => {
    expect(parseMonthDay("July 27th, 2026")).toBe("2026-07-27");
    expect(parseMonthDay("December 31, 2026")).toBe("2026-12-31");
  });
});

describe("extractExplicitShareDate", () => {
  it("reads the fermi.gg homepage style title", () => {
    expect(
      extractExplicitShareDate("Fermi #158 - December 31, 2026"),
    ).toBe("2026-12-31");
  });

  it("reads the fermi.gg example with an ordinal day", () => {
    expect(
      extractExplicitShareDate("Fermi No. 005 - July 27th, 2026"),
    ).toBe("2026-07-27");
  });
});

describe("resolveShareGameDate", () => {
  it("prefers an explicit share date over the league game day", () => {
    expect(
      resolveShareGameDate({
        text: "Fermi #158 - December 31, 2026\n25.2× score",
        fallbackDate: "2026-12-30",
      }),
    ).toEqual({
      gameDate: "2026-12-31",
      dateSource: "share_text",
    });
  });

  it("falls back to the league game day when the share has no calendar date", () => {
    expect(
      resolveShareGameDate({
        text: "Fermi · No. 158\n25.2× score · top 81%",
        fallbackDate: "2026-12-31",
      }),
    ).toEqual({
      gameDate: "2026-12-31",
      dateSource: "league_game_day",
    });
  });
});
