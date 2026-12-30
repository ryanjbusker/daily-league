import "server-only";

import type { PoolClient } from "pg";
import { getPool } from "@/lib/db/client";
import {
  canManageLeague,
  LeagueError,
  requireMembership,
} from "@/lib/leagues/service";
import { scoreWithConfig } from "@/lib/scoring/engine";
import { scoringConfigFromRow } from "@/lib/scoring/from-row";
import type {
  RescorePreview,
  RescorePreviewSample,
} from "@/lib/games/rescore-types";
import type { ScoringConfig, ScoringParams } from "@/lib/scoring/types";

export type { RescorePreview, RescorePreviewSample } from "@/lib/games/rescore-types";

interface ResultRow {
  id: string;
  user_id: string;
  display_name: string;
  game_date: string;
  raw_score: string;
  normalized_score: string;
  scoring_config_id: string;
  formula_version: number;
  status: string;
}

function requireManager(role: string): void {
  if (!canManageLeague(role as "owner" | "admin" | "member")) {
    throw new LeagueError("Only an owner or admin can re-score results");
  }
}

async function loadResults(
  client: PoolClient,
  leagueId: string,
  gameId: string,
): Promise<ResultRow[]> {
  const result = await client.query<ResultRow>(
    `SELECT
       game_results.id,
       game_results.user_id,
       profiles.display_name,
       game_results.game_date::text,
       game_results.raw_score::text,
       game_results.normalized_score::text,
       game_results.scoring_config_id,
       game_results.formula_version,
       game_results.status
     FROM game_results
     JOIN profiles ON profiles.user_id = game_results.user_id
     WHERE game_results.league_id = $1
       AND game_results.game_id = $2
     ORDER BY game_results.submitted_at DESC`,
    [leagueId, gameId],
  );
  return result.rows;
}

function previewFromRows(
  rows: ResultRow[],
  config: ScoringConfig,
  scoringConfigId: string,
): RescorePreview {
  const samples: RescorePreviewSample[] = [];
  let changedCount = 0;

  for (const row of rows) {
    const rawScore = Number(row.raw_score);
    const previousNormalized = Number(row.normalized_score);
    const scored = scoreWithConfig(rawScore, config);
    const changed =
      scored.normalizedScore !== previousNormalized ||
      row.formula_version !== config.formulaVersion ||
      row.scoring_config_id !== scoringConfigId;
    if (changed) changedCount += 1;
    if (samples.length < 5) {
      samples.push({
        resultId: row.id,
        playerName: row.display_name,
        gameDate: row.game_date,
        rawScore,
        previousNormalized,
        newNormalized: scored.normalizedScore,
        previousFormulaVersion: row.formula_version,
      });
    }
  }

  return {
    resultCount: rows.length,
    changedCount,
    samples,
    targetFormulaVersion: config.formulaVersion,
    targetScoringConfigId: scoringConfigId,
  };
}

/**
 * Recompute normalized scores for every result of this league+game under `config`.
 * Raw scores are never changed. Writes an audit row per updated result.
 * Must run inside an open transaction on `client`.
 */
export async function rescoreResultsInTransaction(
  client: PoolClient,
  input: {
    userId: string;
    leagueId: string;
    gameId: string;
    config: ScoringConfig;
    scoringConfigId: string;
  },
): Promise<{ updated: number }> {
  const rows = await loadResults(client, input.leagueId, input.gameId);
  let updated = 0;

  for (const row of rows) {
    const rawScore = Number(row.raw_score);
    const previousNormalized = Number(row.normalized_score);
    const scored = scoreWithConfig(rawScore, input.config);

    if (
      scored.normalizedScore === previousNormalized &&
      row.formula_version === input.config.formulaVersion &&
      row.scoring_config_id === input.scoringConfigId
    ) {
      continue;
    }

    await client.query(
      `INSERT INTO result_score_history (
         result_id, league_id, game_id, raw_score,
         previous_normalized_score, previous_scoring_config_id, previous_formula_version,
         new_normalized_score, new_scoring_config_id, new_formula_version,
         triggered_by
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        row.id,
        input.leagueId,
        input.gameId,
        rawScore,
        previousNormalized,
        row.scoring_config_id,
        row.formula_version,
        scored.normalizedScore,
        input.scoringConfigId,
        input.config.formulaVersion,
        input.userId,
      ],
    );

    await client.query(
      `UPDATE game_results
       SET normalized_score = $2,
           scoring_config_id = $3,
           formula_version = $4,
           updated_at = now()
       WHERE id = $1`,
      [
        row.id,
        scored.normalizedScore,
        input.scoringConfigId,
        input.config.formulaVersion,
      ],
    );
    updated += 1;
  }

  return { updated };
}

export async function previewRescoreWithConfig(
  userId: string,
  leagueId: string,
  gameId: string,
  config: ScoringConfig,
  scoringConfigId: string,
): Promise<RescorePreview> {
  const member = await requireMembership(userId, leagueId);
  requireManager(member.role);

  const pool = getPool();
  const client = await pool.connect();
  try {
    const rows = await loadResults(client, leagueId, gameId);
    return previewFromRows(rows, config, scoringConfigId);
  } finally {
    client.release();
  }
}

/** Preview re-scoring against the league's currently pinned scoring config. */
export async function previewRescoreCurrentConfig(
  userId: string,
  leagueId: string,
  gameId: string,
): Promise<RescorePreview> {
  const member = await requireMembership(userId, leagueId);
  requireManager(member.role);

  const pool = getPool();
  const configRow = await pool.query<{
    scoring_config_id: string;
    version: number;
    formula_type: string;
    direction: string;
    min_raw: string;
    max_raw: string;
    params: ScoringParams | null;
  }>(
    `SELECT
       scoring_configs.id AS scoring_config_id,
       scoring_configs.version,
       scoring_configs.formula_type,
       scoring_configs.direction,
       scoring_configs.min_raw::text,
       scoring_configs.max_raw::text,
       scoring_configs.params
     FROM league_games
     JOIN scoring_configs
       ON scoring_configs.id = COALESCE(
         league_games.scoring_config_id,
         (
           SELECT id FROM scoring_configs
           WHERE game_id = league_games.game_id
           ORDER BY version DESC
           LIMIT 1
         )
       )
     WHERE league_games.league_id = $1 AND league_games.game_id = $2`,
    [leagueId, gameId],
  );
  const row = configRow.rows[0];
  if (!row) throw new LeagueError("Game not found in this league");

  const config = scoringConfigFromRow(row);
  return previewRescoreWithConfig(
    userId,
    leagueId,
    gameId,
    config,
    row.scoring_config_id,
  );
}

/** Apply the currently pinned scoring config to all past results for this league+game. */
export async function rescoreWithCurrentConfig(
  userId: string,
  leagueId: string,
  gameId: string,
): Promise<{ updated: number }> {
  const member = await requireMembership(userId, leagueId);
  requireManager(member.role);

  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const configRow = await client.query<{
      scoring_config_id: string;
      version: number;
      formula_type: string;
      direction: string;
      min_raw: string;
      max_raw: string;
      params: ScoringParams | null;
    }>(
      `SELECT
         scoring_configs.id AS scoring_config_id,
         scoring_configs.version,
         scoring_configs.formula_type,
         scoring_configs.direction,
         scoring_configs.min_raw::text,
         scoring_configs.max_raw::text,
         scoring_configs.params
       FROM league_games
       JOIN scoring_configs
         ON scoring_configs.id = COALESCE(
           league_games.scoring_config_id,
           (
             SELECT id FROM scoring_configs
             WHERE game_id = league_games.game_id
             ORDER BY version DESC
             LIMIT 1
           )
         )
       WHERE league_games.league_id = $1 AND league_games.game_id = $2`,
      [leagueId, gameId],
    );
    const row = configRow.rows[0];
    if (!row) throw new LeagueError("Game not found in this league");

    const config = scoringConfigFromRow(row);
    const result = await rescoreResultsInTransaction(client, {
      userId,
      leagueId,
      gameId,
      config,
      scoringConfigId: row.scoring_config_id,
    });

    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
