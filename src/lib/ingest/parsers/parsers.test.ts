import { describe, expect, it } from "vitest";
import {
  parseFermiShare,
  parseKrillionShare,
  parseMapTapShare,
  parseNoillirkShare,
  parseShareChunks,
  splitSharePaste,
} from "@/lib/ingest/parsers";
import { parseRegexShare } from "@/lib/ingest/parsers/regex";
import { leagueGameDate } from "@/lib/results/game-date";

describe("Krillion parser", () => {
  it("parses the Krillionaire one-line share using the league game day", () => {
    const text = "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟";
    const parsed = parseKrillionShare(text, "2026-12-08");
    expect(parsed).toMatchObject({
      gameSlug: "krillion",
      rawScore: 375,
      gameDate: "2026-12-08",
    });
    expect(parsed?.rawMetadata.puzzleNumber).toBe(146);
    expect(parsed?.rawMetadata.dateSource).toBe("league_game_day");
  });

  it("parses the Mindclub multi-line share", () => {
    const text = `Krillion #120 🦐
430

🦐🐙🐟🦑🐠🐳🦐`;
    const parsed = parseKrillionShare(text, "2026-11-12");
    expect(parsed?.rawScore).toBe(430);
    expect(parsed?.rawMetadata.puzzleNumber).toBe(120);
    expect(parsed?.gameDate).toBe("2026-11-12");
  });

  it("rejects unlimited shares", () => {
    expect(parseKrillionShare("Krillion ∞ 🦐 400", "2026-12-08")).toBeNull();
  });
});

describe("Noillirk parser", () => {
  it("parses the official how-to-play share and maps people to points", () => {
    const text = `Noillirk #12 · 🧍40/100
🔵⚪🟣🔵🟠⚪🟣⚫🟡🔵
Close Call
noillirk.com/c/abc`;
    const parsed = parseNoillirkShare(text, "2026-10-26");
    expect(parsed).toMatchObject({
      gameSlug: "noillirk",
      rawScore: 1000,
      gameDate: "2026-10-26",
    });
    expect(parsed?.rawMetadata.peoplePulled).toBe(40);
    expect(parsed?.rawMetadata.dateSource).toBe("league_game_day");
  });
});

describe("Fermi parser", () => {
  it("parses the Threads share example without inventing an epoch date", () => {
    const text = `Fermi · No. 53
01  1.07×
02  2.74×
03  1.34×
─────────
1.72× score · top 3%
fermi.gg/s/daily`;
    const parsed = parseFermiShare(text, "2026-09-17");
    expect(parsed?.rawScore).toBe(1.72);
    expect(parsed?.rawMetadata.puzzleNumber).toBe(53);
    expect(parsed?.rawMetadata.factors).toEqual([1.07, 2.74, 1.34]);
    expect(parsed?.gameDate).toBe("2026-09-17");
    expect(parsed?.rawMetadata.dateSource).toBe("league_game_day");
  });

  it("dates #158 shared at 07:32 CT on 2026-12-31 as 2026-12-31", () => {
    const text = `Fermi · No. 158
01 ↑ 2.43×
02 ↓ 6.59×
03 ↑ 22,593×
─────────
25.2× score · top 81%
<https://fermi.gg/s/daily>`;
    // 2026-12-31 07:32 America/Chicago = 13:32 UTC
    const receivedAt = new Date("2026-12-31T13:32:09.385Z");
    expect(leagueGameDate(receivedAt)).toBe("2026-12-31");
    const parsed = parseFermiShare(
      text,
      leagueGameDate(receivedAt),
      receivedAt,
    );
    expect(parsed).toMatchObject({
      gameSlug: "fermi",
      rawScore: 25.2,
      gameDate: "2026-12-31",
    });
    expect(parsed?.rawMetadata.puzzleNumber).toBe(158);
    expect(parsed?.rawMetadata.dateSource).toBe("league_game_day");
  });

  it("uses an explicit date from the share text when present", () => {
    const text = `Fermi #158 - December 31, 2026
01 ↑ 2.43×
02 ↓ 6.59×
03 ↑ 22,593×
─────────
25.2× score · top 81%`;
    const parsed = parseFermiShare(text, "2026-12-30");
    expect(parsed?.gameDate).toBe("2026-12-31");
    expect(parsed?.rawMetadata.dateSource).toBe("share_text");
  });
});

describe("MapTap parser", () => {
  it("parses the TechCrunch share example", () => {
    const text = `www.maptap.gg June 18
100🎯 90🎉 97🔥 85🌟 63🤨
Final score: 828`;
    const parsed = parseMapTapShare(text, new Date("2026-06-18T18:00:00Z"));
    expect(parsed).toMatchObject({
      gameSlug: "maptap",
      rawScore: 828,
      gameDate: "2026-06-18",
    });
    expect(parsed?.rawMetadata.rounds).toEqual([100, 90, 97, 85, 63]);
  });
});

describe("multi-paste", () => {
  it("splits and parses several shares", () => {
    const text = `Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟

www.maptap.gg June 18
100🎯 90🎉 97🔥 85🌟 63🤨
Final score: 828`;
    expect(splitSharePaste(text)).toHaveLength(2);
    const { parsed, failures } = parseShareChunks(
      text,
      [
        {
          gameId: "1",
          slug: "krillion",
          name: "Krillion",
          active: true,
          parserConfig: {},
        },
        {
          gameId: "2",
          slug: "maptap",
          name: "MapTap",
          active: true,
          parserConfig: {},
        },
      ],
      new Date("2026-06-18T18:00:00Z"),
    );
    expect(failures).toHaveLength(0);
    expect(parsed.map((row) => row.gameSlug).sort()).toEqual([
      "krillion",
      "maptap",
    ]);
    expect(parsed.find((row) => row.gameSlug === "krillion")?.gameDate).toBe(
      "2026-06-18",
    );
  });
});

describe("regex parser config", () => {
  it("parses a custom game without using puzzleEpoch for dating", () => {
    const parsed = parseRegexShare(
      "Wordle 1234 3/6",
      "wordle",
      {
        mode: "regex",
        pattern: "Wordle\\s+(?<puzzle>\\d+)\\s+(?<score>\\d+)/6",
        puzzleEpoch: "2021-06-19",
      },
      "2026-01-01",
    );
    expect(parsed?.rawScore).toBe(3);
    expect(parsed?.gameSlug).toBe("wordle");
    expect(parsed?.gameDate).toBe("2026-01-01");
    expect(parsed?.rawMetadata.dateSource).toBe("league_game_day");
    expect(parsed?.rawMetadata.puzzleEpochIgnored).toBe(true);
  });
});
