/**
 * One-time repair, gated by FIX_DUPLICATE_FERMI=1.
 * Restores the owner's morning scores and leaves the extra Daily Gamers league
 * that made one Fermi share show up twice. Does nothing unless that flag is set.
 */
import { Pool } from "pg";

const ORIGINAL_DAILY_GAMERS = "9bd60b42-aceb-4250-a671-ef4a477d4135";
const DUPLICATE_DAILY_GAMERS = "70974e2d-71df-4e38-9bc0-8959cf4c2f81";
const RESTORE_IDS = [
  "9d1aecd4-8564-4b57-a252-67f5449c0aef", // Fermi 2026-12-30 raw 2.38
  "4d9af7a6-8913-4a82-ab67-0295a57e26d5", // Krillion 2026-12-30 raw 410
  "e368a6e9-4d0d-4e12-a736-0262d303a0aa", // Noillirk 2026-12-30 raw 300
];

async function main(): Promise<void> {
  if (process.env.FIX_DUPLICATE_FERMI !== "1") {
    console.log("FIX_DUPLICATE_FERMI is not 1; skipping duplicate Fermi repair");
    return;
  }

  const email = process.env.OWNER_EMAIL?.trim();
  const connectionString = process.env.DATABASE_URL;
  if (!email) throw new Error("OWNER_EMAIL is required");
  if (!connectionString) throw new Error("DATABASE_URL is required");

  const pool = new Pool({ connectionString, max: 1 });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const owner = await client.query<{ id: string }>(
      `SELECT id FROM "user" WHERE lower(email) = lower($1)`,
      [email],
    );
    const userId = owner.rows[0]?.id;
    if (!userId) throw new Error("No account found for OWNER_EMAIL");

    const duplicate = await client.query<{
      name: string;
      owner_user_id: string;
    }>(`SELECT name, owner_user_id FROM leagues WHERE id = $1`, [
      DUPLICATE_DAILY_GAMERS,
    ]);
    const league = duplicate.rows[0];
    if (!league || league.name !== "Daily Gamers" || league.owner_user_id !== userId) {
      throw new Error("Duplicate Daily Gamers league did not match the expected owner league");
    }

    const members = await client.query<{ user_id: string; status: string }>(
      `SELECT user_id, status FROM league_members WHERE league_id = $1`,
      [DUPLICATE_DAILY_GAMERS],
    );
    const activeOthers = members.rows.filter(
      (row) => row.status === "active" && row.user_id !== userId,
    );
    if (activeOthers.length > 0) {
      throw new Error("Duplicate Daily Gamers has another active member; leaving it unchanged");
    }

    const activeOnDuplicate = await client.query<{ n: string }>(
      `SELECT count(*)::text AS n
       FROM game_results
       WHERE league_id = $1 AND status = 'active'`,
      [DUPLICATE_DAILY_GAMERS],
    );
    if (Number(activeOnDuplicate.rows[0]?.n ?? "0") > 0) {
      throw new Error("Duplicate Daily Gamers has active scores; leaving it unchanged");
    }

    const restored = await client.query(
      `UPDATE game_results
       SET status = 'active', updated_at = now()
       WHERE id = ANY($1::uuid[])
         AND user_id = $2
         AND league_id = $3
         AND status = 'void'
         AND NOT EXISTS (
           SELECT 1
           FROM game_results AS current
           WHERE current.user_id = game_results.user_id
             AND current.league_id = game_results.league_id
             AND current.game_id = game_results.game_id
             AND current.game_date = game_results.game_date
             AND current.status = 'active'
         )`,
      [RESTORE_IDS, userId, ORIGINAL_DAILY_GAMERS],
    );
    console.log(`Restored ${restored.rowCount ?? 0} morning scores`);

    const left = await client.query(
      `UPDATE league_members
       SET status = 'left', updated_at = now()
       WHERE league_id = $1
         AND user_id = $2
         AND status = 'active'`,
      [DUPLICATE_DAILY_GAMERS, userId],
    );
    console.log(`Left duplicate Daily Gamers membership: ${left.rowCount ?? 0}`);

    const active = await client.query<{
      league: string;
      game: string;
      game_date: string;
      raw_score: string;
    }>(
      `SELECT leagues.name AS league, games.name AS game,
              game_results.game_date::text AS game_date,
              game_results.raw_score::text AS raw_score
       FROM game_results
       JOIN leagues ON leagues.id = game_results.league_id
       JOIN games ON games.id = game_results.game_id
       WHERE game_results.user_id = $1
         AND game_results.status = 'active'
       ORDER BY leagues.name, games.name`,
      [userId],
    );
    console.log(`Owner active scores after repair: ${active.rows.length}`);
    for (const row of active.rows) {
      console.log(
        `${row.league} | ${row.game} | ${row.game_date} | raw ${row.raw_score}`,
      );
    }

    const memberships = await client.query<{ name: string; status: string }>(
      `SELECT leagues.name, league_members.status
       FROM league_members
       JOIN leagues ON leagues.id = league_members.league_id
       WHERE league_members.user_id = $1
       ORDER BY leagues.name, league_members.status`,
      [userId],
    );
    for (const row of memberships.rows) {
      console.log(`membership ${row.name} | ${row.status}`);
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Duplicate Fermi repair failed";
  console.error(message);
  process.exit(1);
});
