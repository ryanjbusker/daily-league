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

describe("Krillion parser", () => {
  it("parses the Krillionaire one-line share", () => {
    const text = "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟";
    const parsed = parseKrillionShare(text);
    expect(parsed).toMatchObject({
      gameSlug: "krillion",
      rawScore: 375,
      gameDate: "2026-12-08",
    });
    expect(parsed?.rawMetadata.puzzleNumber).toBe(146);
  });

  it("parses the Mindclub multi-line share", () => {
    const text = `Krillion #120 🦐
430

🦐🐙🐟🦑🐠🐳🦐`;
    const parsed = parseKrillionShare(text);
    expect(parsed?.rawScore).toBe(430);
    expect(parsed?.rawMetadata.puzzleNumber).toBe(120);
  });

  it("rejects unlimited shares", () => {
    expect(parseKrillionShare("Krillion ∞ 🦐 400")).toBeNull();
  });
});

describe("Noillirk parser", () => {
  it("parses the official how-to-play share and maps people to points", () => {
    const text = `Noillirk #12 · 🧍40/100
🔵⚪🟣🔵🟠⚪🟣⚫🟡🔵
Close Call
noillirk.com/c/abc`;
    const parsed = parseNoillirkShare(text);
    expect(parsed).toMatchObject({
      gameSlug: "noillirk",
      rawScore: 1000,
      gameDate: "2026-10-26",
    });
    expect(parsed?.rawMetadata.peoplePulled).toBe(40);
  });
});

describe("Fermi parser", () => {
  it("parses the Threads share example", () => {
    const text = `Fermi · No. 53
01  1.07×
02  2.74×
03  1.34×
─────────
1.72× score · top 3%
fermi.gg/s/daily`;
    const parsed = parseFermiShare(text);
    expect(parsed?.rawScore).toBe(1.72);
    expect(parsed?.rawMetadata.puzzleNumber).toBe(53);
    expect(parsed?.rawMetadata.factors).toEqual([1.07, 2.74, 1.34]);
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
    const { parsed, failures } = parseShareChunks(text, [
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
    ], new Date("2026-06-18T18:00:00Z"));
    expect(failures).toHaveLength(0);
    expect(parsed.map((row) => row.gameSlug).sort()).toEqual([
      "krillion",
      "maptap",
    ]);
  });
});

describe("regex parser config", () => {
  it("parses a custom game from named groups", () => {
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
  });
});
