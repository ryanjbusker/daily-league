import { leagueGameDate } from "@/lib/results/game-date";
import type {
  LeagueGameParseTarget,
  ParseFailure,
  ParsedShare,
  ParserConfig,
} from "@/lib/ingest/types";
import { parseFermiShare, looksLikeFermi } from "./fermi";
import { parseKrillionShare, looksLikeKrillion } from "./krillion";
import { parseMapTapShare, looksLikeMapTap } from "./maptap";
import { parseNoillirkShare, looksLikeNoillirk } from "./noillirk";
import { parseRegexShare } from "./regex";

const BUILTIN_HEADERS = [
  "Krillion\\b",
  "Noillirk\\b",
  "Fermi\\b",
  "(?:www\\.)?maptap\\.gg\\b",
];

export function splitSharePaste(
  text: string,
  customHeaderPatterns: string[] = [],
): string[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const extras = customHeaderPatterns.map((pattern) => pattern.trim()).filter(Boolean);
  const alternation = [...BUILTIN_HEADERS, ...extras].join("|");
  let splitter: RegExp;
  try {
    splitter = new RegExp(`(?=(?:^|\\n)\\s*(?:${alternation}))`, "i");
  } catch {
    return [normalized];
  }
  const parts = normalized
    .split(splitter)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [normalized];
}

/** Regex fragments used to cut multi-game pastes (header is already a pattern). */
function activeHeaderPatterns(games: LeagueGameParseTarget[]): string[] {
  const headers: string[] = [];
  for (const game of games) {
    if (!game.active) continue;
    const config = (game.parserConfig ?? {}) as ParserConfig;
    if (!(config && "mode" in config && config.mode === "regex")) continue;
    if (config.header?.trim()) {
      try {
        // Validate before including in the splitter.
        new RegExp(config.header, "i");
        headers.push(config.header.trim());
      } catch {
        /* skip invalid header regex */
      }
      continue;
    }
    if (game.name.trim()) {
      headers.push(game.name.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    }
  }
  return headers;
}

function parseBuiltin(
  chunk: string,
  fallbackDate: string,
  receivedAt: Date,
): ParsedShare | null {
  if (looksLikeKrillion(chunk)) {
    return parseKrillionShare(chunk, fallbackDate, receivedAt);
  }
  if (looksLikeNoillirk(chunk)) {
    return parseNoillirkShare(chunk, fallbackDate, receivedAt);
  }
  if (looksLikeFermi(chunk)) {
    return parseFermiShare(chunk, fallbackDate, receivedAt);
  }
  if (looksLikeMapTap(chunk)) {
    return parseMapTapShare(chunk, receivedAt);
  }
  return null;
}

function parseCustom(
  chunk: string,
  game: LeagueGameParseTarget,
  fallbackDate: string,
  receivedAt: Date,
): ParsedShare | null {
  const config = (game.parserConfig ?? {}) as ParserConfig;
  if (!config || !("mode" in config) || config.mode !== "regex") return null;
  if (config.header && !new RegExp(config.header, "i").test(chunk)) {
    return null;
  }
  return parseRegexShare(chunk, game.slug, config, fallbackDate, receivedAt);
}

export function parseShareChunks(
  text: string,
  games: LeagueGameParseTarget[],
  receivedAt: Date = new Date(),
): { parsed: ParsedShare[]; failures: ParseFailure[] } {
  const fallbackDate = leagueGameDate(receivedAt);
  const chunks = splitSharePaste(text, activeHeaderPatterns(games));
  const parsed: ParsedShare[] = [];
  const failures: ParseFailure[] = [];
  const active = games.filter((game) => game.active);
  const bySlug = new Map(active.map((game) => [game.slug, game]));

  for (const chunk of chunks) {
    const builtin = parseBuiltin(chunk, fallbackDate, receivedAt);
    if (builtin) {
      if (!bySlug.has(builtin.gameSlug)) {
        failures.push({
          sourceText: chunk,
          reason: `${builtin.gameSlug} is not enabled in this league`,
        });
        continue;
      }
      parsed.push(builtin);
      continue;
    }

    let matched: ParsedShare | null = null;
    for (const game of active) {
      if (["krillion", "noillirk", "fermi", "maptap"].includes(game.slug)) {
        continue;
      }
      matched = parseCustom(chunk, game, fallbackDate, receivedAt);
      if (matched) break;
    }
    if (matched) {
      parsed.push(matched);
      continue;
    }

    failures.push({
      sourceText: chunk,
      reason: "No parser matched this text",
    });
  }

  return { parsed, failures };
}

export {
  parseKrillionShare,
  parseNoillirkShare,
  parseFermiShare,
  parseMapTapShare,
  parseRegexShare,
};
