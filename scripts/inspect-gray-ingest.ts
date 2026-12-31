/**
 * Read-only lookup, gated by INSPECT_GRAY_INGEST=1.
 * Logs Gray's Dec 31 morning ingest_messages / results for diagnosis.
 * Does nothing unless that flag is set. Does not change any rows.
 */
import { Pool } from "pg";

async function main(): Promise<void> {
  if (process.env.INSPECT_GRAY_INGEST !== "1") {
    console.log("INSPECT_GRAY_INGEST is not 1; skipping gray ingest inspection");
    return;
  }

  const email =
    process.env.INSPECT_EMAIL?.trim() ||
    process.env.OWNER_EMAIL?.trim() ||
    "ryanjbusker@gmail.com";
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required");

  const since = process.env.INSPECT_SINCE?.trim() || "2026-12-31T11:00:00Z";
  const pool = new Pool({ connectionString, max: 1 });
  try {
    const owner = await pool.query<{ id: string; name: string | null }>(
      `SELECT id, name FROM "user" WHERE lower(email) = lower($1)`,
      [email],
    );
    const user = owner.rows[0];
    if (!user) throw new Error(`No account found for ${email}`);
    console.log(`INSPECT user ${user.id} | ${user.name ?? "(no name)"} | ${email}`);

    const memberships = await pool.query<{
      league_id: string;
      league: string;
      status: string;
      role: string;
    }>(
      `SELECT
         league_members.league_id,
         leagues.name AS league,
         league_members.status,
         league_members.role
       FROM league_members
       JOIN leagues ON leagues.id = league_members.league_id
       WHERE league_members.user_id = $1
       ORDER BY leagues.name, league_members.status`,
      [user.id],
    );
    console.log(`Memberships: ${memberships.rows.length}`);
    for (const row of memberships.rows) {
      console.log(
        `member ${row.league_id} | ${row.league} | status=${row.status} | role=${row.role}`,
      );
    }

    const messages = await pool.query<{
      id: string;
      channel: string;
      league_id: string | null;
      status: string;
      error_message: string | null;
      raw_text: string | null;
      parse_outcome: unknown;
      created_result_ids: string[] | null;
      received_at: string;
      created_at: string;
    }>(
      `SELECT
         id,
         channel,
         league_id,
         status,
         error_message,
         raw_text,
         parse_outcome,
         created_result_ids,
         received_at::text AS received_at,
         created_at::text AS created_at
       FROM ingest_messages
       WHERE user_id = $1
         AND received_at >= $2::timestamptz
       ORDER BY received_at`,
      [user.id, since],
    );
    console.log(`Ingest messages since ${since}: ${messages.rows.length}`);
    for (const row of messages.rows) {
      console.log(
        `ingest ${row.id} | ch=${row.channel} | league=${row.league_id ?? "null"} | status=${row.status} | received=${row.received_at}`,
      );
      console.log(`  error=${row.error_message ?? "(none)"}`);
      console.log(
        `  raw=${JSON.stringify((row.raw_text ?? "").slice(0, 240))}`,
      );
      console.log(
        `  created_result_ids=${JSON.stringify(row.created_result_ids ?? [])}`,
      );
      console.log(`  parse_outcome=${JSON.stringify(row.parse_outcome)}`);
    }

    const results = await pool.query<{
      id: string;
      league_id: string;
      league: string;
      game_id: string;
      game: string;
      slug: string;
      game_date: string;
      raw_score: string;
      normalized_score: string | null;
      status: string;
      submitted_at: string;
      created_at: string;
    }>(
      `SELECT
         game_results.id,
         game_results.league_id,
         leagues.name AS league,
         game_results.game_id,
         games.name AS game,
         games.slug,
         game_results.game_date::text AS game_date,
         game_results.raw_score::text AS raw_score,
         game_results.normalized_score::text AS normalized_score,
         game_results.status,
         game_results.submitted_at::text AS submitted_at,
         game_results.created_at::text AS created_at
       FROM game_results
       JOIN leagues ON leagues.id = game_results.league_id
       JOIN games ON games.id = game_results.game_id
       WHERE game_results.user_id = $1
         AND game_results.created_at >= $2::timestamptz
       ORDER BY game_results.created_at`,
      [user.id, since],
    );
    console.log(`Results since ${since}: ${results.rows.length}`);
    for (const row of results.rows) {
      console.log(
        `result ${row.id} | ${row.league} (${row.league_id}) | ${row.slug}/${row.game} | date=${row.game_date} | raw=${row.raw_score} | norm=${row.normalized_score} | status=${row.status} | submitted=${row.submitted_at} | created=${row.created_at}`,
      );
    }

    const history = await pool.query<{
      id: string;
      result_id: string;
      league_id: string;
      previous_normalized_score: string;
      new_normalized_score: string;
      created_at: string;
    }>(
      `SELECT
         result_score_history.id,
         result_score_history.result_id,
         result_score_history.league_id,
         result_score_history.previous_normalized_score::text AS previous_normalized_score,
         result_score_history.new_normalized_score::text AS new_normalized_score,
         result_score_history.created_at::text AS created_at
       FROM result_score_history
       JOIN game_results ON game_results.id = result_score_history.result_id
       WHERE game_results.user_id = $1
         AND result_score_history.created_at >= $2::timestamptz
       ORDER BY result_score_history.created_at`,
      [user.id, since],
    );
    console.log(`Score history since ${since}: ${history.rows.length}`);
    for (const row of history.rows) {
      console.log(
        `history ${row.id} | result=${row.result_id} | league=${row.league_id} | ${row.previous_normalized_score}→${row.new_normalized_score} | ${row.created_at}`,
      );
    }

    const enabled = await pool.query<{
      league_id: string;
      league: string;
      slug: string;
      name: string;
      active: boolean;
    }>(
      `SELECT
         league_games.league_id,
         leagues.name AS league,
         games.slug,
         games.name,
         league_games.active
       FROM league_games
       JOIN leagues ON leagues.id = league_games.league_id
       JOIN games ON games.id = league_games.game_id
       JOIN league_members ON league_members.league_id = leagues.id
         AND league_members.user_id = $1
       ORDER BY leagues.name, games.slug`,
      [user.id],
    );
    console.log(`League games for user: ${enabled.rows.length}`);
    for (const row of enabled.rows) {
      console.log(
        `league_game ${row.league} | ${row.slug} | ${row.name} | active=${row.active} | member_league=${row.league_id}`,
      );
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
