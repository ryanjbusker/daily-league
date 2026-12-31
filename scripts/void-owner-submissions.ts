/**
 * One-time cleanup, gated by VOID_OWNER_SUBMISSIONS=1.
 * Voids the owner account's active scores so those games can be submitted again.
 * Does nothing unless that flag is set.
 */
import { Pool } from "pg";

async function main(): Promise<void> {
  if (process.env.VOID_OWNER_SUBMISSIONS !== "1") {
    console.log("VOID_OWNER_SUBMISSIONS is not 1; skipping score cleanup");
    return;
  }

  const email = process.env.OWNER_EMAIL?.trim();
  const connectionString = process.env.DATABASE_URL;
  if (!email) throw new Error("OWNER_EMAIL is required to void owner submissions");
  if (!connectionString) throw new Error("DATABASE_URL is required");

  const pool = new Pool({ connectionString, max: 1 });
  try {
    const owner = await pool.query<{ id: string; email: string }>(
      `SELECT id, email FROM "user" WHERE lower(email) = lower($1)`,
      [email],
    );
    const userId = owner.rows[0]?.id;
    if (!userId) {
      throw new Error(`No account found for OWNER_EMAIL`);
    }

    const existing = await pool.query<{
      id: string;
      league: string;
      game: string;
      game_date: string;
      raw_score: string;
      submitted_at: string;
    }>(
      `SELECT
         game_results.id,
         leagues.name AS league,
         games.name AS game,
         game_results.game_date::text AS game_date,
         game_results.raw_score::text AS raw_score,
         game_results.submitted_at::text AS submitted_at
       FROM game_results
       JOIN leagues ON leagues.id = game_results.league_id
       JOIN games ON games.id = game_results.game_id
       WHERE game_results.user_id = $1
         AND game_results.status = 'active'
       ORDER BY game_results.submitted_at`,
      [userId],
    );

    console.log(
      `Owner active scores before cleanup: ${existing.rows.length}`,
    );
    for (const row of existing.rows) {
      console.log(
        `${row.league} | ${row.game} | ${row.game_date} | raw ${row.raw_score} | ${row.submitted_at}`,
      );
    }

    const updated = await pool.query(
      `UPDATE game_results
       SET status = 'void', updated_at = now()
       WHERE user_id = $1
         AND status = 'active'`,
      [userId],
    );
    console.log(`Voided ${updated.rowCount ?? 0} active owner scores`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Score cleanup failed";
  console.error(message);
  process.exit(1);
});
