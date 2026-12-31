import "server-only";

import { getPool } from "@/lib/db/client";
import { findUserIdByIdentity } from "@/lib/ingest/identities";
import { parseShareChunks } from "@/lib/ingest/parsers";
import type {
  IngestInput,
  IngestParsedItem,
  IngestResult,
  LeagueGameParseTarget,
  ParserConfig,
} from "@/lib/ingest/types";
import { summarizeMultiLeagueIngest } from "@/lib/ingest/outcome-summary";
import { getVisionProvider } from "@/lib/ingest/vision";
import {
  LeagueError,
  listLeagues,
  requireMembership,
} from "@/lib/leagues/service";
import {
  previewNormalizedScore,
  submitResult,
} from "@/lib/results/service";

async function loadParseTargets(
  leagueId: string,
): Promise<LeagueGameParseTarget[]> {
  const result = await getPool().query<{
    gameId: string;
    slug: string;
    name: string;
    active: boolean;
    parserConfig: ParserConfig;
  }>(
    `SELECT
       games.id AS "gameId",
       games.slug,
       games.name,
       league_games.active,
       COALESCE(games.parser_config, '{}'::jsonb) AS "parserConfig"
     FROM league_games
     JOIN games ON games.id = league_games.game_id
     WHERE league_games.league_id = $1
       AND (games.league_id IS NULL OR games.league_id = $1)`,
    [leagueId],
  );
  return result.rows;
}

async function resolveUserId(input: IngestInput): Promise<string | null> {
  if (input.userId) return input.userId;
  if (!input.sender) return null;
  return findUserIdByIdentity(input.sender.kind, input.sender.value);
}

type LeagueResolution =
  | { ok: true; leagueIds: string[] }
  | { ok: false; message: string };

/**
 * Leagues that should receive this ingest.
 * Default: every active league the player belongs to.
 * Optional `leagueIds` filters to a chosen subset (membership checked).
 * A lone legacy `leagueId` does not restrict targets — submit is all-leagues
 * unless the caller passes `leagueIds`.
 */
export async function resolveLeagueIds(
  userId: string | null,
  options: {
    leagueIds?: string[] | null;
    leagueId?: string | null;
  } = {},
): Promise<LeagueResolution> {
  void options.leagueId;
  if (!userId) {
    return {
      ok: false,
      message:
        "Could not resolve league (sign in to a league account, or pass leagueIds)",
    };
  }

  const leagues = await listLeagues(userId);
  if (leagues.length === 0) {
    return {
      ok: false,
      message:
        "This account is not in a league yet. Join a league, then share again.",
    };
  }

  const requested = (options.leagueIds ?? [])
    .map((id) => String(id || "").trim())
    .filter(Boolean);
  if (requested.length === 0) {
    return { ok: true, leagueIds: leagues.map((league) => league.id) };
  }

  const membershipIds = new Set(leagues.map((league) => league.id));
  const selected: string[] = [];
  for (const id of requested) {
    if (!membershipIds.has(id)) {
      try {
        await requireMembership(userId, id);
      } catch (error) {
        if (error instanceof LeagueError) {
          return { ok: false, message: error.message };
        }
        throw error;
      }
    }
    if (!selected.includes(id)) selected.push(id);
  }
  if (selected.length === 0) {
    return {
      ok: false,
      message: "No leagues selected for this submit",
    };
  }
  return { ok: true, leagueIds: selected };
}

/**
 * When dating from the submission day (no date in the share), a puzzle number
 * lower than one already recorded for that game/day is treated as an old share
 * that must not silently land on today.
 */
async function highestPuzzleSeenForGameDay(input: {
  userId: string;
  gameId: string;
  gameDate: string;
}): Promise<number | null> {
  const result = await getPool().query<{ maxPuzzle: string | null }>(
    `SELECT MAX((raw_metadata->>'puzzleNumber')::int)::text AS "maxPuzzle"
     FROM game_results
     WHERE user_id = $1
       AND game_id = $2
       AND game_date = $3
       AND status = 'active'
       AND raw_metadata ? 'puzzleNumber'`,
    [input.userId, input.gameId, input.gameDate],
  );
  const value = result.rows[0]?.maxPuzzle;
  if (value == null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function puzzleNumberFromShare(share: {
  rawMetadata: Record<string, unknown>;
}): number | null {
  const raw = share.rawMetadata.puzzleNumber;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string" && /^\d+$/.test(raw)) return Number(raw);
  return null;
}

function dateSourceFromShare(share: {
  rawMetadata: Record<string, unknown>;
}): string | null {
  const raw = share.rawMetadata.dateSource;
  return typeof raw === "string" ? raw : null;
}

async function collectText(input: IngestInput): Promise<{
  text: string;
  imageRefs: string[];
  visionError?: string;
}> {
  const imageRefs = input.images ?? [];
  const parts: string[] = [];
  if (input.text?.trim()) parts.push(input.text.trim());

  if (imageRefs.length > 0) {
    const vision = getVisionProvider();
    if (!vision) {
      return {
        text: parts.join("\n\n"),
        imageRefs,
        visionError:
          "Screenshot received but no vision provider is configured (set INGEST_VISION_PROVIDER + key)",
      };
    }
    for (const ref of imageRefs) {
      try {
        const extracted = await vision.extractShareText(
          ref.startsWith("data:")
            ? {
                base64: ref.replace(/^data:[^;]+;base64,/, ""),
                mimeType: ref.match(/^data:([^;]+)/)?.[1],
              }
            : { url: ref },
        );
        if (extracted.trim()) parts.push(extracted.trim());
      } catch (error) {
        return {
          text: parts.join("\n\n"),
          imageRefs,
          visionError:
            error instanceof Error ? error.message : "Vision extraction failed",
        };
      }
    }
  }

  return { text: parts.join("\n\n"), imageRefs };
}

export async function ingestMessage(input: IngestInput): Promise<IngestResult> {
  const receivedAt =
    input.receivedAt instanceof Date
      ? input.receivedAt
      : input.receivedAt
        ? new Date(input.receivedAt)
        : new Date();

  const userId = await resolveUserId(input);
  const leagueResolution = await resolveLeagueIds(userId, {
    leagueIds: input.leagueIds,
    leagueId: input.leagueId,
  });
  const leagueIds = leagueResolution.ok ? leagueResolution.leagueIds : [];
  const leagueId = leagueIds.length === 1 ? leagueIds[0] : null;
  const leagueNameById = new Map<string, string>();
  if (userId) {
    for (const league of await listLeagues(userId)) {
      leagueNameById.set(league.id, league.name);
    }
  }
  // Explicit leagueId may not be in listLeagues yet (rare); keep a fallback.
  if (input.leagueId && !leagueNameById.has(input.leagueId)) {
    leagueNameById.set(input.leagueId, "league");
  }

  const { text, imageRefs, visionError } = await collectText(input);

  const inserted = await getPool().query<{ id: string }>(
    `INSERT INTO ingest_messages (
       channel, sender_kind, sender_value, user_id, league_id,
       raw_text, image_refs, received_at, external_id, status
     ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, 'received')
     RETURNING id`,
    [
      input.channel,
      input.sender?.kind ?? null,
      input.sender?.value ?? null,
      userId,
      leagueId,
      text || null,
      JSON.stringify(imageRefs),
      receivedAt.toISOString(),
      input.externalId ?? null,
    ],
  );
  const ingestMessageId = inserted.rows[0].id;

  const fail = async (
    status: IngestResult["status"],
    errorMessage: string,
    extra: Partial<IngestResult> = {},
  ): Promise<IngestResult> => {
    await getPool().query(
      `UPDATE ingest_messages
       SET status = $2, error_message = $3, parse_outcome = $4::jsonb, updated_at = now()
       WHERE id = $1`,
      [
        ingestMessageId,
        status,
        errorMessage,
        JSON.stringify({ failures: extra.failures ?? [], items: extra.items ?? [] }),
      ],
    );
    return {
      ingestMessageId,
      status,
      items: extra.items ?? [],
      failures: extra.failures ?? [],
      createdResultIds: [],
      errorMessage,
    };
  };

  if (visionError && !text) {
    return fail("needs_review", visionError);
  }
  if (!text.trim()) {
    return fail("needs_review", "Empty message: no text and no extractable images");
  }
  if (!userId) {
    return fail("needs_review", "Unknown sender — link a phone/email on Profile");
  }
  if (leagueIds.length === 0) {
    return fail(
      "needs_review",
      leagueResolution.ok
        ? "Could not resolve league"
        : leagueResolution.message,
    );
  }

  const items: IngestParsedItem[] = [];
  const failures: IngestResult["failures"] = [];
  if (visionError) {
    failures.push({ sourceText: "[images]", reason: visionError });
  }

  for (const targetLeagueId of leagueIds) {
    const leagueName =
      leagueNameById.get(targetLeagueId) ?? targetLeagueId;
    const games = await loadParseTargets(targetLeagueId);
    const parsedShare = parseShareChunks(text, games, receivedAt);
    // Tag parse failures with the league so multi-league partial success
    // can explain which league could not read the share.
    for (const failure of parsedShare.failures) {
      failures.push({
        sourceText: failure.sourceText,
        reason: `${failure.reason} (${leagueName})`,
      });
    }

    const bySlug = new Map(games.map((game) => [game.slug, game]));
    for (const share of parsedShare.parsed) {
      const game = bySlug.get(share.gameSlug);
      if (!game || !game.active) {
        failures.push({
          sourceText: share.sourceText,
          reason: `${share.gameSlug} is not enabled in ${leagueName}`,
        });
        continue;
      }
      const puzzleNumber = puzzleNumberFromShare(share);
      const dateSource = dateSourceFromShare(share);
      // Multi-league / undated shares that fall back to "today" must not
      // silently accept an older puzzle number already superseded that day.
      if (
        leagueIds.length > 1 &&
        dateSource === "league_game_day" &&
        puzzleNumber != null
      ) {
        const highest = await highestPuzzleSeenForGameDay({
          userId,
          gameId: game.gameId,
          gameDate: share.gameDate,
        });
        if (highest != null && puzzleNumber < highest) {
          items.push({
            parsed: share,
            gameId: game.gameId,
            gameName: game.name,
            leagueId: targetLeagueId,
            leagueName,
            normalizedScore: null,
            formulaVersion: null,
            status: "error",
            error: `Puzzle #${puzzleNumber} looks older than #${highest} already recorded for ${share.gameDate}; needs review (share may be from a previous day)`,
          });
          continue;
        }
      }
      try {
        const preview = await previewNormalizedScore(
          userId,
          targetLeagueId,
          game.gameId,
          share.rawScore,
        );
        items.push({
          parsed: share,
          gameId: game.gameId,
          gameName: game.name,
          leagueId: targetLeagueId,
          leagueName,
          normalizedScore: preview.normalizedScore,
          formulaVersion: preview.formulaVersion,
          status: "ready",
        });
      } catch (error) {
        items.push({
          parsed: share,
          gameId: game.gameId,
          gameName: game.name,
          leagueId: targetLeagueId,
          leagueName,
          normalizedScore: null,
          formulaVersion: null,
          status: "error",
          error: error instanceof Error ? error.message : "Preview failed",
        });
      }
    }
  }

  if (items.length === 0) {
    return fail("needs_review", "Nothing parseable as a game result", { failures, items });
  }

  if (input.previewOnly) {
    await getPool().query(
      `UPDATE ingest_messages
       SET status = 'parsed', parse_outcome = $2::jsonb, updated_at = now()
       WHERE id = $1`,
      [ingestMessageId, JSON.stringify({ items, failures })],
    );
    return {
      ingestMessageId,
      status: "parsed",
      items,
      failures,
      createdResultIds: [],
    };
  }

  const createdResultIds: string[] = [];
  for (const item of items) {
    if (item.status !== "ready" || !item.leagueId) continue;
    const leagueLabel = item.leagueName ?? item.leagueId;
    try {
      const created = await submitResult({
        userId,
        leagueId: item.leagueId,
        gameId: item.gameId,
        gameDate: item.parsed.gameDate,
        rawScore: item.parsed.rawScore,
        rawMetadata: {
          ...item.parsed.rawMetadata,
          ingestChannel: input.channel,
          ingestMessageId,
          sourceText: item.parsed.sourceText,
        },
      });
      createdResultIds.push(created.resultId);
      item.normalizedScore = created.normalizedScore;
      item.formulaVersion = created.formulaVersion;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Submit failed";
      if (/already submitted/i.test(message)) {
        item.status = "duplicate";
        item.error = `Already submitted in ${leagueLabel}`;
      } else {
        item.status = "error";
        item.error = message;
      }
    }
  }

  const summary = summarizeMultiLeagueIngest({
    items,
    failures,
    createdResultIds,
  });
  const status: IngestResult["status"] = summary.status;

  await getPool().query(
    `UPDATE ingest_messages
     SET status = $2,
         parse_outcome = $3::jsonb,
         created_result_ids = $4::uuid[],
         error_message = $5,
         updated_at = now()
     WHERE id = $1`,
    [
      ingestMessageId,
      status,
      JSON.stringify({ items, failures, summary }),
      createdResultIds,
      summary.errorMessage,
    ],
  );

  return {
    ingestMessageId,
    status,
    items,
    failures,
    createdResultIds,
    errorMessage: summary.errorMessage ?? undefined,
  };
}
