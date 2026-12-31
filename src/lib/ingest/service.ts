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
  | { ok: true; leagueId: string }
  | { ok: false; message: string };

/**
 * Pick the league for an ingest.
 * Share clients often omit leagueId. One membership is unambiguous.
 * Several memberships use the league of the player's latest active result,
 * otherwise the first league by name — the same default the app uses.
 */
async function resolveLeagueId(
  userId: string | null,
  explicit: string | null | undefined,
): Promise<LeagueResolution> {
  if (explicit) {
    if (userId) {
      try {
        await requireMembership(userId, explicit);
      } catch (error) {
        if (error instanceof LeagueError) {
          return { ok: false, message: error.message };
        }
        throw error;
      }
    }
    return { ok: true, leagueId: explicit };
  }
  if (!userId) {
    return {
      ok: false,
      message: "Could not resolve league (pass leagueId, or sign in to a league account)",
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
  if (leagues.length === 1) return { ok: true, leagueId: leagues[0].id };

  const recent = await getPool().query<{ league_id: string }>(
    `SELECT league_id
     FROM game_results
     WHERE user_id = $1
       AND status = 'active'
       AND league_id = ANY($2::uuid[])
     ORDER BY submitted_at DESC
     LIMIT 1`,
    [userId, leagues.map((league) => league.id)],
  );
  return {
    ok: true,
    leagueId: recent.rows[0]?.league_id ?? leagues[0].id,
  };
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
  const leagueResolution = await resolveLeagueId(userId, input.leagueId);
  const leagueId = leagueResolution.ok ? leagueResolution.leagueId : null;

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
  if (!leagueId) {
    return fail(
      "needs_review",
      leagueResolution.ok
        ? "Could not resolve league"
        : leagueResolution.message,
    );
  }

  const games = await loadParseTargets(leagueId);
  const { parsed, failures } = parseShareChunks(text, games, receivedAt);
  if (visionError) {
    failures.push({ sourceText: "[images]", reason: visionError });
  }

  const bySlug = new Map(games.map((game) => [game.slug, game]));
  const items: IngestParsedItem[] = [];

  for (const share of parsed) {
    const game = bySlug.get(share.gameSlug);
    if (!game || !game.active) {
      failures.push({
        sourceText: share.sourceText,
        reason: `${share.gameSlug} is not enabled`,
      });
      continue;
    }
    try {
      const preview = await previewNormalizedScore(
        userId,
        leagueId,
        game.gameId,
        share.rawScore,
      );
      items.push({
        parsed: share,
        gameId: game.gameId,
        gameName: game.name,
        normalizedScore: preview.normalizedScore,
        formulaVersion: preview.formulaVersion,
        status: "ready",
      });
    } catch (error) {
      items.push({
        parsed: share,
        gameId: game.gameId,
        gameName: game.name,
        normalizedScore: null,
        formulaVersion: null,
        status: "error",
        error: error instanceof Error ? error.message : "Preview failed",
      });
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
    if (item.status !== "ready") continue;
    try {
      const created = await submitResult({
        userId,
        leagueId,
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
        item.error = message;
      } else {
        item.status = "error";
        item.error = message;
      }
    }
  }

  const anyReadySubmitted = createdResultIds.length > 0;
  const anyProblem =
    failures.length > 0 ||
    items.some((item) => item.status === "error" || item.status === "duplicate");
  const status: IngestResult["status"] = anyReadySubmitted
    ? anyProblem
      ? "needs_review"
      : "submitted"
    : "needs_review";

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
      JSON.stringify({ items, failures }),
      createdResultIds,
      status === "needs_review"
        ? "Some items need review (duplicates, errors, or unparsed text)"
        : null,
    ],
  );

  return {
    ingestMessageId,
    status,
    items,
    failures,
    createdResultIds,
  };
}
