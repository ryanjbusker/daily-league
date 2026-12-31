/**
 * Read-only lookup, gated by INSPECT_OWNER_SCORES=1.
 * Logs league, game, and score ids so a duplicate Fermi submit can be diagnosed.
 * Does nothing unless that flag is set. Does not change any rows.
 */
import { Pool } from "pg";

async function main(): Promise<void> {
  if (process.env.INSPECT_OWNER_SCORES !== "1") {
    console.log("INSPECT_OWNER_SCORES is not 1; skipping score inspection");
    return;
  }

  const email = process.env.OWNER_EMAIL?.trim();
  const connectionString = process.env.DATABASE_URL;
  if (!email) throw new Error("OWNER_EMAIL is required to inspect owner scores");
  if (!connectionString) throw new Error("DATABASE_URL is required");

  const pool = new Pool({ connectionString, max: 1 });
  try {
    const owner = await pool.query<{ id: string }>(
      `SELECT id FROM "user" WHERE lower(email) = lower($1)`,
      [email],
    );
    const userId = owner.rows[0]?.id;
    if (!userId) throw new Error("No account found for OWNER_EMAIL");

    const leagues = await pool.query<{
      id: string;
      name: string;
      created_at: string;
      member: boolean;
    }>(
      `SELECT
         leagues.id,
         leagues.name,
         leagues.created_at::text AS created_at,
         EXISTS (
           SELECT 1 FROM league_members
           WHERE league_members.league_id = leagues.id
             AND league_members.user_id = $1
             AND league_members.status = 'active'
         ) AS member
       FROM leagues
       ORDER BY leagues.created_at`,
      [userId],
    );
    console.log(`Leagues: ${leagues.rows.length}`);
    for (const row of leagues.rows) {
      console.log(
        `league ${row.id} | ${row.name} | member=${row.member} | ${row.created_at}`,
      );
    }

    const members = await pool.query<{
      league_id: string;
      league: string;
      display_name: string;
      role: string;
      status: string;
      is_owner_account: boolean;
    }>(
      `SELECT
         league_members.league_id,
         leagues.name AS league,
         profiles.display_name,
         league_members.role,
         league_members.status,
         league_members.user_id = $1 AS is_owner_account
       FROM league_members
       JOIN leagues ON leagues.id = league_members.league_id
       JOIN profiles ON profiles.user_id = league_members.user_id
       ORDER BY leagues.created_at, profiles.display_name`,
      [userId],
    );
    console.log(`League members: ${members.rows.length}`);
    for (const row of members.rows) {
      console.log(
        `member ${row.league} ${row.league_id} | ${row.display_name} | ${row.role} | ${row.status} | ownerAccount=${row.is_owner_account}`,
      );
    }

    const counts = await pool.query<{
      league_id: string;
      league: string;
      status: string;
      n: string;
    }>(
      `SELECT
         game_results.league_id,
         leagues.name AS league,
         game_results.status,
         count(*)::text AS n
       FROM game_results
       JOIN leagues ON leagues.id = game_results.league_id
       GROUP BY game_results.league_id, leagues.name, game_results.status
       ORDER BY leagues.name, game_results.status`,
    );
    console.log(`Result counts: ${counts.rows.length}`);
    for (const row of counts.rows) {
      console.log(
        `count ${row.league} ${row.league_id} | ${row.status} | ${row.n}`,
      );
    }

    const games = await pool.query<{
      id: string;
      slug: string;
      name: string;
      league_id: string | null;
      active: boolean;
    }>(
      `SELECT id, slug, name, league_id, active
       FROM games
       WHERE slug ILIKE '%fermi%' OR name ILIKE '%fermi%'
       ORDER BY league_id NULLS FIRST, slug`,
    );
    console.log(`Fermi games: ${games.rows.length}`);
    for (const row of games.rows) {
      console.log(
        `game ${row.id} | ${row.slug} | ${row.name} | league=${row.league_id ?? "catalog"} | active=${row.active}`,
      );
    }

    const enabled = await pool.query<{
      league_id: string;
      league: string;
      game_id: string;
      slug: string;
      name: string;
      active: boolean;
    }>(
      `SELECT
         league_games.league_id,
         leagues.name AS league,
         games.id AS game_id,
         games.slug,
         games.name,
         league_games.active
       FROM league_games
       JOIN leagues ON leagues.id = league_games.league_id
       JOIN games ON games.id = league_games.game_id
       WHERE games.slug ILIKE '%fermi%' OR games.name ILIKE '%fermi%'
       ORDER BY leagues.name, games.slug`,
    );
    console.log(`Enabled Fermi league games: ${enabled.rows.length}`);
    for (const row of enabled.rows) {
      console.log(
        `enabled ${row.league} ${row.league_id} | ${row.game_id} | ${row.slug} | ${row.name} | active=${row.active}`,
      );
    }

    const results = await pool.query<{
      id: string;
      league_id: string;
      league: string;
      game_id: string;
      slug: string;
      game: string;
      game_date: string;
      raw_score: string;
      status: string;
      submitted_at: string;
    }>(
      `SELECT
         game_results.id,
         game_results.league_id,
         leagues.name AS league,
         game_results.game_id,
         games.slug,
         games.name AS game,
         game_results.game_date::text AS game_date,
         game_results.raw_score::text AS raw_score,
         game_results.status,
         game_results.submitted_at::text AS submitted_at
       FROM game_results
       JOIN leagues ON leagues.id = game_results.league_id
       JOIN games ON games.id = game_results.game_id
       WHERE game_results.user_id = $1
       ORDER BY game_results.submitted_at`,
      [userId],
    );
    console.log(`Owner results: ${results.rows.length}`);
    for (const row of results.rows) {
      console.log(
        `result ${row.id} | ${row.status} | ${row.league} ${row.league_id} | ${row.game} ${row.slug} ${row.game_id} | ${row.game_date} | raw ${row.raw_score} | ${row.submitted_at}`,
      );
    }

    const ingests = await pool.query<{
      id: string;
      channel: string;
      status: string;
      received_at: string;
      created_result_ids: string[] | null;
      error_message: string | null;
      parse_outcome: unknown;
    }>(
      `SELECT
         id,
         channel,
         status,
         received_at::text AS received_at,
         created_result_ids,
         error_message,
         parse_outcome
       FROM ingest_messages
       WHERE user_id = $1
       ORDER BY received_at DESC
       LIMIT 12`,
      [userId],
    );
    console.log(`Recent owner ingests: ${ingests.rows.length}`);
    for (const row of ingests.rows) {
      const outcome = row.parse_outcome as
        | {
            items?: Array<{
              status?: string;
              leagueId?: string;
              gameId?: string;
              gameName?: string;
              error?: string;
              parsed?: { gameSlug?: string; gameDate?: string; rawScore?: number };
            }>;
            failures?: Array<{ reason?: string; sourceText?: string }>;
          }
        | null;
      const items = (outcome?.items ?? []).map((item) => ({
        status: item.status,
        leagueId: item.leagueId,
        gameId: item.gameId,
        game: item.parsed?.gameSlug ?? item.gameName,
        date: item.parsed?.gameDate,
        score: item.parsed?.rawScore,
        error: item.error,
      }));
      const failures = (outcome?.failures ?? []).map((failure) => ({
        reason: failure.reason,
        text: (failure.sourceText ?? "").slice(0, 80),
      }));
      console.log(
        `ingest ${row.id} | ${row.channel} | ${row.status} | ${row.received_at} | results=${(row.created_result_ids ?? []).join(",") || "-"} | error=${row.error_message ?? "-"}`,
      );
      console.log(`ingest-items ${row.id} | ${JSON.stringify(items)}`);
      console.log(`ingest-failures ${row.id} | ${JSON.stringify(failures)}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Score inspection failed";
  console.error(message);
  process.exit(0);
});
