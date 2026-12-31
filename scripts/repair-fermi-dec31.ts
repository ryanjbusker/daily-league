/**
 * One-time repair for Gray's mis-dated Fermi #158 share.
 * Gated by REPAIR_FERMI_DEC31=1. Logs every change. Only touches Gray's rows.
 * Uses pg + scoring engine directly (no server-only Next imports).
 */
import { Pool } from "pg";

import { scoreWithConfig } from "../src/lib/scoring/engine";
import { scoringConfigFromRow } from "../src/lib/scoring/from-row";
import type { ScoringParams } from "../src/lib/scoring/types";
import { validateRawAgainstConfig } from "../src/lib/scoring/validate-raw";

const RESULT_ID = "1152b947-ce35-4439-8ea5-6159d9bd6d73";
const INGEST_ID = "fbbaac88-aa94-43c2-b7a1-c545ed230954";
const DAILY_LEAGUE_ID = "964e5c32-163d-4b31-90de-51eb270c90f8";
const DAILY_GAMERS_ID = "9bd60b42-aceb-4250-a671-ef4a477d4135";
const OWNER_EMAIL = "ryanjbusker@gmail.com";
const RAW_SCORE = 25.2;
const GAME_DATE = "2026-12-31";

async function main(): Promise<void> {
  if (process.env.REPAIR_FERMI_DEC31 !== "1") {
    console.log("REPAIR_FERMI_DEC31 is not 1; skipping Fermi date repair");
    return;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required");

  const pool = new Pool({ connectionString, max: 1 });
  try {
    const owner = await pool.query<{ id: string }>(
      `SELECT id FROM "user" WHERE lower(email) = lower($1)`,
      [OWNER_EMAIL],
    );
    const userId = owner.rows[0]?.id;
    if (!userId) throw new Error(`No account for ${OWNER_EMAIL}`);
    console.log(`REPAIR user ${userId}`);

    const fermi = await pool.query<{ id: string }>(
      `SELECT id FROM games WHERE slug = 'fermi' LIMIT 1`,
    );
    const gameId = fermi.rows[0]?.id;
    if (!gameId) throw new Error("fermi game missing");

    // Audit other Fermi rows that look epoch-dated (report only).
    const epochish = await pool.query<{
      id: string;
      league: string;
      game_date: string;
      raw_score: string;
      puzzle: string | null;
      date_source: string | null;
      user_email: string;
    }>(
      `SELECT
         game_results.id,
         leagues.name AS league,
         game_results.game_date::text AS game_date,
         game_results.raw_score::text AS raw_score,
         game_results.raw_metadata->>'puzzleNumber' AS puzzle,
         game_results.raw_metadata->>'dateSource' AS date_source,
         "user".email AS user_email
       FROM game_results
       JOIN leagues ON leagues.id = game_results.league_id
       JOIN games ON games.id = game_results.game_id
       JOIN "user" ON "user".id = game_results.user_id
       WHERE games.slug = 'fermi'
         AND game_results.status = 'active'
         AND (
           game_results.raw_metadata->>'dateSource' = 'puzzle_epoch_unverified'
           OR (
             game_results.raw_metadata->>'puzzleNumber' = '158'
             AND game_results.game_date = '2026-12-30'
           )
         )
       ORDER BY game_results.submitted_at`,
    );
    console.log(`Epoch-dated / suspect Fermi rows found: ${epochish.rows.length}`);
    for (const row of epochish.rows) {
      console.log(
        `suspect ${row.id} | ${row.user_email} | ${row.league} | date=${row.game_date} | puzzle=${row.puzzle} | source=${row.date_source} | raw=${row.raw_score}`,
      );
    }

    const dailyLeague = await pool.query<{
      id: string;
      game_date: string;
      raw_score: string;
      status: string;
    }>(
      `SELECT id, game_date::text AS game_date, raw_score::text AS raw_score, status
       FROM game_results WHERE id = $1`,
      [RESULT_ID],
    );
    const moveRow = dailyLeague.rows[0];
    if (!moveRow) {
      console.log(`Daily League result ${RESULT_ID} not found; skip move`);
    } else if (moveRow.game_date === GAME_DATE) {
      console.log(
        `Daily League result ${RESULT_ID} already on ${GAME_DATE}; skip move`,
      );
    } else {
      const conflict = await pool.query<{ id: string }>(
        `SELECT id FROM game_results
         WHERE user_id = $1
           AND league_id = $2
           AND game_id = $3
           AND game_date = $4
           AND status = 'active'
           AND id <> $5`,
        [userId, DAILY_LEAGUE_ID, gameId, GAME_DATE, RESULT_ID],
      );
      if (conflict.rows[0]) {
        console.log(
          `CONFLICT: Daily League already has Fermi on ${GAME_DATE} (${conflict.rows[0].id}); not moving ${RESULT_ID}`,
        );
      } else {
        await pool.query(
          `UPDATE game_results
           SET game_date = $2,
               raw_metadata = jsonb_set(
                 jsonb_set(
                   COALESCE(raw_metadata, '{}'::jsonb),
                   '{dateSource}',
                   '"repair_league_game_day"'
                 ),
                 '{repairedFrom}',
                 to_jsonb($3::text)
               ),
               updated_at = now()
           WHERE id = $1`,
          [RESULT_ID, GAME_DATE, moveRow.game_date],
        );
        console.log(
          `MOVED Daily League result ${RESULT_ID}: game_date ${moveRow.game_date} → ${GAME_DATE} (raw=${moveRow.raw_score})`,
        );
      }
    }

    const gamersExisting = await pool.query<{ id: string; raw_score: string }>(
      `SELECT id, raw_score::text AS raw_score
       FROM game_results
       WHERE user_id = $1
         AND league_id = $2
         AND game_id = $3
         AND game_date = $4
         AND status = 'active'`,
      [userId, DAILY_GAMERS_ID, gameId, GAME_DATE],
    );
    if (gamersExisting.rows[0]) {
      console.log(
        `Daily Gamers already has ${GAME_DATE} Fermi ${gamersExisting.rows[0].id} raw=${gamersExisting.rows[0].raw_score}; skip create`,
      );
    } else {
      const ingest = await pool.query<{
        id: string;
        raw_text: string | null;
      }>(`SELECT id, raw_text FROM ingest_messages WHERE id = $1`, [INGEST_ID]);
      const message = ingest.rows[0];
      if (!message?.raw_text?.trim()) {
        throw new Error(`Ingest ${INGEST_ID} missing raw_text; cannot recreate`);
      }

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
           scoring_configs.min_raw::text AS min_raw,
           scoring_configs.max_raw::text AS max_raw,
           scoring_configs.params
         FROM league_games
         JOIN scoring_configs
           ON scoring_configs.id = league_games.scoring_config_id
         WHERE league_games.league_id = $1
           AND league_games.game_id = $2
           AND league_games.active = true`,
        [DAILY_GAMERS_ID, gameId],
      );
      const config = configRow.rows[0];
      if (!config) {
        throw new Error("Daily Gamers Fermi scoring config missing");
      }
      const scoring = scoringConfigFromRow(config);
      validateRawAgainstConfig(RAW_SCORE, scoring);
      const scored = scoreWithConfig(RAW_SCORE, scoring);

      const inserted = await pool.query<{ id: string }>(
        `INSERT INTO game_results (
           user_id, league_id, game_id, game_date,
           raw_score, normalized_score, scoring_config_id, formula_version,
           raw_metadata, status
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8,
           $9::jsonb, 'active'
         )
         RETURNING id`,
        [
          userId,
          DAILY_GAMERS_ID,
          gameId,
          GAME_DATE,
          scored.rawScore,
          scored.normalizedScore,
          config.scoring_config_id,
          scored.formulaVersion,
          JSON.stringify({
            puzzleNumber: 158,
            dateSource: "repair_league_game_day",
            ingestChannel: "ios",
            ingestMessageId: INGEST_ID,
            sourceText: message.raw_text,
            repaired: true,
          }),
        ],
      );
      const newId = inserted.rows[0].id;
      console.log(
        `CREATED Daily Gamers result ${newId}: Fermi raw=${scored.rawScore} norm=${scored.normalizedScore} formula=${scored.formulaVersion} date=${GAME_DATE} from ingest ${INGEST_ID}`,
      );

      await pool.query(
        `UPDATE ingest_messages
         SET created_result_ids = (
               SELECT ARRAY(
                 SELECT DISTINCT x
                 FROM unnest(
                   COALESCE(created_result_ids, '{}'::uuid[]) || $2::uuid[]
                 ) AS x
               )
             ),
             updated_at = now()
         WHERE id = $1`,
        [INGEST_ID, [newId]],
      );
      console.log(`Updated ingest ${INGEST_ID} created_result_ids to include ${newId}`);
    }

    const dec30 = await pool.query<{ id: string; raw_score: string }>(
      `SELECT id, raw_score::text AS raw_score
       FROM game_results
       WHERE user_id = $1
         AND league_id = $2
         AND game_id = $3
         AND game_date = '2026-12-30'
         AND status = 'active'`,
      [userId, DAILY_GAMERS_ID, gameId],
    );
    console.log(
      `Daily Gamers Dec 30 Fermi rows left untouched: ${dec30.rows.length}`,
    );
    for (const row of dec30.rows) {
      console.log(`  keep ${row.id} raw=${row.raw_score}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
