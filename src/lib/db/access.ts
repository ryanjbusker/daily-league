import "server-only";

import type { PoolClient } from "pg";
import { canViewLeague } from "@/lib/leagues/access";
import { getPool } from "./client";

export interface LeagueSummary {
  id: string;
  name: string;
}

export interface LeagueResultRow {
  id: string;
  userId: string;
  gameId: string;
  gameDate: string;
  rawScore: string;
  normalizedScore: string;
  status: string;
}

/**
 * Run league queries as the non-owner app role, with the viewer id set for RLS.
 * Every query in the callback must still filter by membership. RLS is a second
 * check, not the only check.
 */
export async function withLeagueAccess<T>(
  userId: string,
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  if (!userId) {
    throw new Error("A signed-in user is required");
  }

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL ROLE daily_league_app");
    await client.query("SELECT set_config('app.current_user_id', $1, true)", [
      userId,
    ]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function listLeaguesForUser(userId: string): Promise<LeagueSummary[]> {
  return withLeagueAccess(userId, async (client) => {
    const membership = await client.query<{ league_id: string }>(
      `SELECT league_id
       FROM league_members
       WHERE user_id = $1 AND status = 'active'`,
      [userId],
    );
    const leagueIds = membership.rows.map((row) => row.league_id);
    if (leagueIds.length === 0) return [];

    const leagues = await client.query<LeagueSummary>(
      `SELECT id, name
       FROM leagues
       WHERE id = ANY($1::uuid[])
       ORDER BY name`,
      [leagueIds],
    );
    return leagues.rows;
  });
}

export async function getLeagueForUser(
  userId: string,
  leagueId: string,
): Promise<LeagueSummary | null> {
  return withLeagueAccess(userId, async (client) => {
    const membership = await client.query<{
      user_id: string;
      league_id: string;
      status: "active" | "invited" | "left";
    }>(
      `SELECT user_id, league_id, status
       FROM league_members
       WHERE user_id = $1 AND league_id = $2`,
      [userId, leagueId],
    );
    const row = membership.rows[0];
    if (
      !canViewLeague(
        row
          ? { userId: row.user_id, leagueId: row.league_id, status: row.status }
          : null,
        userId,
        leagueId,
      )
    ) {
      return null;
    }

    const league = await client.query<LeagueSummary>(
      `SELECT id, name FROM leagues WHERE id = $1`,
      [leagueId],
    );
    return league.rows[0] ?? null;
  });
}

export async function listLeagueResultsForUser(
  userId: string,
  leagueId: string,
): Promise<LeagueResultRow[]> {
  const league = await getLeagueForUser(userId, leagueId);
  if (!league) return [];

  return withLeagueAccess(userId, async (client) => {
    const results = await client.query<LeagueResultRow>(
      `SELECT
         id,
         user_id AS "userId",
         game_id AS "gameId",
         game_date::text AS "gameDate",
         raw_score AS "rawScore",
         normalized_score AS "normalizedScore",
         status
       FROM game_results
       WHERE league_id = $1 AND status = 'active'
       ORDER BY game_date DESC, submitted_at DESC`,
      [leagueId],
    );
    return results.rows;
  });
}
