import "server-only";

import { getPool } from "@/lib/db/client";
import {
  canManageLeague,
  LeagueError,
  requireMembership,
} from "@/lib/leagues/service";
import { leagueGameDate } from "@/lib/results/game-date";
import { scoreWithConfig } from "@/lib/scoring/engine";
import { scoringConfigFromRow } from "@/lib/scoring/from-row";
import { validateRawAgainstConfig } from "@/lib/scoring/validate-raw";
import type { ScoringParams } from "@/lib/scoring/types";

export interface SubmissionRow {
  id: string;
  gameName: string;
  gameSlug: string;
  gameDate: string;
  rawScore: string;
  normalizedScore: string;
  formulaVersion: number;
  status: string;
}

export interface CorrectionRow {
  id: string;
  resultId: string;
  playerName: string;
  gameName: string;
  gameDate: string;
  currentRaw: string;
  proposedRaw: string;
  proposedNormalized: string;
  status: string;
}

function assertGameDate(gameDate: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(gameDate)) {
    throw new LeagueError("Game date must be YYYY-MM-DD");
  }
  const today = leagueGameDate();
  if (gameDate > today) {
    throw new LeagueError("A game date cannot be in the future");
  }
}

async function activeGameConfig(leagueId: string, gameId: string) {
  const result = await getPool().query<{
    slug: string;
    version: number;
    formula_type: string;
    direction: string;
    min_raw: string;
    max_raw: string;
    params: ScoringParams | null;
    scoring_config_id: string;
  }>(
    `SELECT
       games.slug,
       scoring_configs.version,
       scoring_configs.formula_type,
       scoring_configs.direction,
       scoring_configs.min_raw::text,
       scoring_configs.max_raw::text,
       scoring_configs.params,
       scoring_configs.id AS scoring_config_id
     FROM league_games
     JOIN games ON games.id = league_games.game_id
     JOIN scoring_configs
       ON scoring_configs.id = COALESCE(
         league_games.scoring_config_id,
         (
           SELECT id FROM scoring_configs
           WHERE game_id = games.id
           ORDER BY version DESC
           LIMIT 1
         )
       )
     WHERE league_games.league_id = $1
       AND league_games.game_id = $2
       AND league_games.active = true`,
    [leagueId, gameId],
  );
  const row = result.rows[0];
  if (!row) throw new LeagueError("That game is not enabled in this league");
  return row;
}

function scoreRaw(
  rawScore: number,
  row: {
    version: number;
    formula_type: string;
    direction: string;
    min_raw: string;
    max_raw: string;
    params: ScoringParams | null;
  },
) {
  const config = scoringConfigFromRow(row);
  validateRawAgainstConfig(rawScore, config);
  return scoreWithConfig(rawScore, config);
}

export async function submitResult(input: {
  userId: string;
  leagueId: string;
  gameId: string;
  gameDate: string;
  rawScore: number;
  rawMetadata?: Record<string, unknown>;
}): Promise<{ resultId: string; normalizedScore: number; formulaVersion: number }> {
  await requireMembership(input.userId, input.leagueId);
  assertGameDate(input.gameDate);
  const config = await activeGameConfig(input.leagueId, input.gameId);
  const scored = scoreRaw(input.rawScore, config);

  try {
    const inserted = await getPool().query<{ id: string }>(
      `INSERT INTO game_results (
         user_id, league_id, game_id, game_date,
         raw_score, normalized_score, scoring_config_id, formula_version,
         raw_metadata, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, 'active')
       RETURNING id`,
      [
        input.userId,
        input.leagueId,
        input.gameId,
        input.gameDate,
        scored.rawScore,
        scored.normalizedScore,
        config.scoring_config_id,
        scored.formulaVersion,
        JSON.stringify(input.rawMetadata ?? {}),
      ],
    );
    return {
      resultId: inserted.rows[0].id,
      normalizedScore: scored.normalizedScore,
      formulaVersion: scored.formulaVersion,
    };
  } catch (error) {
    if (
      typeof error === "object" &&
      error &&
      "code" in error &&
      error.code === "23505"
    ) {
      throw new LeagueError(
        "You already submitted that game for this date. Ask an admin to correct it.",
      );
    }
    throw error;
  }
}

/** Score a raw value without writing — used by Quick submit preview. */
export async function previewNormalizedScore(
  userId: string,
  leagueId: string,
  gameId: string,
  rawScore: number,
): Promise<{ normalizedScore: number; formulaVersion: number }> {
  await requireMembership(userId, leagueId);
  const config = await activeGameConfig(leagueId, gameId);
  const scored = scoreRaw(rawScore, config);
  return {
    normalizedScore: scored.normalizedScore,
    formulaVersion: scored.formulaVersion,
  };
}

export async function listMySubmissions(
  userId: string,
  leagueId: string,
): Promise<SubmissionRow[]> {
  await requireMembership(userId, leagueId);
  const result = await getPool().query<SubmissionRow>(
    `SELECT
       game_results.id,
       games.name AS "gameName",
       games.slug AS "gameSlug",
       game_results.game_date::text AS "gameDate",
       game_results.raw_score::text AS "rawScore",
       game_results.normalized_score::text AS "normalizedScore",
       game_results.formula_version AS "formulaVersion",
       game_results.status
     FROM game_results
     JOIN games ON games.id = game_results.game_id
     WHERE game_results.league_id = $1
       AND game_results.user_id = $2
       AND game_results.status = 'active'
     ORDER BY game_results.game_date DESC, games.name`,
    [leagueId, userId],
  );
  return result.rows;
}

export async function listMySubmissionsForDate(
  userId: string,
  leagueId: string,
  gameDate: string,
): Promise<SubmissionRow[]> {
  await requireMembership(userId, leagueId);
  assertGameDate(gameDate);
  const result = await getPool().query<SubmissionRow>(
    `SELECT
       game_results.id,
       games.name AS "gameName",
       games.slug AS "gameSlug",
       game_results.game_date::text AS "gameDate",
       game_results.raw_score::text AS "rawScore",
       game_results.normalized_score::text AS "normalizedScore",
       game_results.formula_version AS "formulaVersion",
       game_results.status
     FROM game_results
     JOIN games ON games.id = game_results.game_id
     WHERE game_results.league_id = $1
       AND game_results.user_id = $2
       AND game_results.game_date = $3
       AND game_results.status = 'active'
     ORDER BY games.name`,
    [leagueId, userId, gameDate],
  );
  return result.rows;
}

/** Soft-delete (void) a result the user just submitted — used by extension Undo. */
export async function undoOwnResult(input: {
  userId: string;
  resultId: string;
  /** Max age in milliseconds (default 2 minutes). */
  maxAgeMs?: number;
}): Promise<{ voided: true; gameName: string; gameDate: string }> {
  const maxAgeMs = input.maxAgeMs ?? 2 * 60 * 1000;
  const result = await getPool().query<{
    id: string;
    user_id: string;
    submitted_at: Date;
    gameName: string;
    gameDate: string;
  }>(
    `SELECT
       game_results.id,
       game_results.user_id,
       game_results.submitted_at,
       games.name AS "gameName",
       game_results.game_date::text AS "gameDate"
     FROM game_results
     JOIN games ON games.id = game_results.game_id
     WHERE game_results.id = $1
       AND game_results.status = 'active'`,
    [input.resultId],
  );
  const row = result.rows[0];
  if (!row || row.user_id !== input.userId) {
    throw new LeagueError("Submission not found");
  }
  const age = Date.now() - new Date(row.submitted_at).getTime();
  if (age > maxAgeMs) {
    throw new LeagueError("Undo window expired (2 minutes)");
  }
  const updated = await getPool().query(
    `UPDATE game_results
     SET status = 'void', updated_at = now()
     WHERE id = $1 AND status = 'active'`,
    [input.resultId],
  );
  if (updated.rowCount === 0) {
    throw new LeagueError("Submission not found");
  }
  return { voided: true, gameName: row.gameName, gameDate: row.gameDate };
}

export async function requestCorrection(input: {
  userId: string;
  leagueId: string;
  resultId: string;
  rawScore: number;
}): Promise<void> {
  await requireMembership(input.userId, input.leagueId);
  const current = await getPool().query<{
    user_id: string;
    game_id: string;
    slug: string;
  }>(
    `SELECT game_results.user_id, game_results.game_id, games.slug
     FROM game_results
     JOIN games ON games.id = game_results.game_id
     WHERE game_results.id = $1
       AND game_results.league_id = $2
       AND game_results.status = 'active'`,
    [input.resultId, input.leagueId],
  );
  const row = current.rows[0];
  if (!row || row.user_id !== input.userId) {
    throw new LeagueError("You can only correct your own submission");
  }
  const config = await activeGameConfig(input.leagueId, row.game_id);
  const scored = scoreRaw(input.rawScore, config);

  try {
    await getPool().query(
      `INSERT INTO score_corrections (
         result_id, league_id, requested_by, proposed_raw, proposed_normalized,
         scoring_config_id, formula_version, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')`,
      [
        input.resultId,
        input.leagueId,
        input.userId,
        scored.rawScore,
        scored.normalizedScore,
        config.scoring_config_id,
        scored.formulaVersion,
      ],
    );
  } catch (error) {
    if (
      typeof error === "object" &&
      error &&
      "code" in error &&
      error.code === "23505"
    ) {
      throw new LeagueError("A correction for that score is already waiting");
    }
    throw error;
  }
}

export async function listPendingCorrections(
  userId: string,
  leagueId: string,
): Promise<CorrectionRow[]> {
  const member = await requireMembership(userId, leagueId);
  if (!canManageLeague(member.role)) {
    throw new LeagueError("Only an owner or admin can review corrections");
  }
  const result = await getPool().query<CorrectionRow>(
    `SELECT
       score_corrections.id,
       score_corrections.result_id AS "resultId",
       profiles.display_name AS "playerName",
       games.name AS "gameName",
       game_results.game_date::text AS "gameDate",
       game_results.raw_score::text AS "currentRaw",
       score_corrections.proposed_raw::text AS "proposedRaw",
       score_corrections.proposed_normalized::text AS "proposedNormalized",
       score_corrections.status
     FROM score_corrections
     JOIN game_results ON game_results.id = score_corrections.result_id
     JOIN games ON games.id = game_results.game_id
     JOIN profiles ON profiles.user_id = score_corrections.requested_by
     WHERE score_corrections.league_id = $1
       AND score_corrections.status = 'pending'
     ORDER BY score_corrections.created_at`,
    [leagueId],
  );
  return result.rows;
}

export async function reviewCorrection(input: {
  userId: string;
  leagueId: string;
  correctionId: string;
  approve: boolean;
}): Promise<void> {
  const member = await requireMembership(input.userId, input.leagueId);
  if (!canManageLeague(member.role)) {
    throw new LeagueError("Only an owner or admin can review corrections");
  }

  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const correction = await client.query<{
      id: string;
      result_id: string;
      proposed_raw: string;
      proposed_normalized: string;
      scoring_config_id: string;
      formula_version: number;
      status: string;
    }>(
      `SELECT id, result_id, proposed_raw::text, proposed_normalized::text,
              scoring_config_id, formula_version, status
       FROM score_corrections
       WHERE id = $1 AND league_id = $2
       FOR UPDATE`,
      [input.correctionId, input.leagueId],
    );
    const row = correction.rows[0];
    if (!row || row.status !== "pending") {
      throw new LeagueError("That correction is no longer pending");
    }

    if (input.approve) {
      const current = await client.query<{
        user_id: string;
        game_id: string;
        game_date: string;
      }>(
        `SELECT user_id, game_id, game_date::text
         FROM game_results
         WHERE id = $1 AND status = 'active'
         FOR UPDATE`,
        [row.result_id],
      );
      const result = current.rows[0];
      if (!result) throw new LeagueError("The original score is no longer active");

      await client.query(
        `UPDATE game_results
         SET status = 'superseded', updated_at = now()
         WHERE id = $1`,
        [row.result_id],
      );
      await client.query(
        `INSERT INTO game_results (
           user_id, league_id, game_id, game_date,
           raw_score, normalized_score, scoring_config_id, formula_version, status
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'active')`,
        [
          result.user_id,
          input.leagueId,
          result.game_id,
          result.game_date,
          row.proposed_raw,
          row.proposed_normalized,
          row.scoring_config_id,
          row.formula_version,
        ],
      );
    }

    await client.query(
      `UPDATE score_corrections
       SET status = $2, reviewed_by = $3, reviewed_at = now(), updated_at = now()
       WHERE id = $1`,
      [input.correctionId, input.approve ? "approved" : "rejected", input.userId],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
