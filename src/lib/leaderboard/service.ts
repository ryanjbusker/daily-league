import "server-only";

import { getPool } from "@/lib/db/client";
import {
  LeagueError,
  listMembers,
  requireMembership,
  type MemberWithParticipation,
} from "@/lib/leagues/service";
import { weightedAverage } from "@/lib/leaderboard/average";
import {
  daysInclusive,
  resolveLeaderboardWindow,
  type LeaderboardRange,
} from "@/lib/leaderboard/range";
import { leagueGameDate } from "@/lib/results/game-date";
import { participationRate } from "@/lib/statistics/participation";

export { formatWeightBadge } from "@/lib/leaderboard/average";
export {
  daysInclusive,
  parseLeaderboardRange,
  resolveLeaderboardWindow,
  type LeaderboardRange,
} from "@/lib/leaderboard/range";

export interface LeaderboardGameWeight {
  gameId: string;
  name: string;
  weight: number;
}

export interface LeaderboardRow {
  userId: string;
  displayName: string;
  score: number | null;
  participation: number | null;
  submitted: number;
  expected: number;
  eligible: boolean;
}

export interface LeaderboardResult {
  rows: LeaderboardRow[];
  /** Current league_games weights — applied at read time, never snapshotted on results. */
  games: LeaderboardGameWeight[];
  range: LeaderboardRange;
  startDate: string;
  endDate: string;
}

/**
 * Overall (or per-game) leaderboard. Weights always come from the current
 * league_games.weight at read time. Per-game normalized scores are stored on
 * results and are not affected by weight changes — only the overall average is.
 */
export async function leagueLeaderboard(
  userId: string,
  leagueId: string,
  options: { range?: LeaderboardRange; gameId?: string | null } = {},
): Promise<LeaderboardResult> {
  await requireMembership(userId, leagueId);
  const pool = getPool();
  const range = options.range ?? "all";

  const league = await pool.query<{
    created_at: Date;
    settings: { participationMinimum?: number };
  }>("SELECT created_at, settings FROM leagues WHERE id = $1", [leagueId]);
  const created = league.rows[0];
  if (!created) {
    return {
      rows: [],
      games: [],
      range,
      startDate: leagueGameDate(),
      endDate: leagueGameDate(),
    };
  }

  const games = await pool.query<{
    game_id: string;
    name: string;
    weight: string;
  }>(
    `SELECT league_games.game_id, games.name, league_games.weight::text
     FROM league_games
     JOIN games ON games.id = league_games.game_id
     WHERE league_games.league_id = $1 AND league_games.active = true
     ORDER BY games.name`,
    [leagueId],
  );

  const gameIdFilter = options.gameId?.trim() || null;
  if (gameIdFilter && !games.rows.some((g) => g.game_id === gameIdFilter)) {
    throw new LeagueError("Game is not active in this league");
  }

  const activeGames = gameIdFilter
    ? games.rows.filter((g) => g.game_id === gameIdFilter)
    : games.rows;

  const weights = new Map(
    activeGames.map((row) => [row.game_id, Number(row.weight)]),
  );
  const gameWeights: LeaderboardGameWeight[] = games.rows.map((row) => ({
    gameId: row.game_id,
    name: row.name,
    weight: Number(row.weight),
  }));

  const { startDate, endDate } = resolveLeaderboardWindow({
    range,
    leagueCreatedAt: created.created_at,
  });
  const dayCount = Math.max(1, daysInclusive(startDate, endDate));
  const expected = dayCount * activeGames.length;
  const minimum = created.settings?.participationMinimum ?? 0.5;

  const members = await pool.query<{ user_id: string; display_name: string }>(
    `SELECT league_members.user_id, profiles.display_name
     FROM league_members
     JOIN profiles ON profiles.user_id = league_members.user_id
     WHERE league_members.league_id = $1
       AND league_members.status = 'active'`,
    [leagueId],
  );

  const results = await pool.query<{
    user_id: string;
    game_id: string;
    normalized_score: string;
  }>(
    gameIdFilter
      ? `SELECT user_id, game_id, normalized_score::text
         FROM game_results
         WHERE league_id = $1
           AND status = 'active'
           AND game_date >= $2
           AND game_date <= $3
           AND game_id = $4`
      : `SELECT user_id, game_id, normalized_score::text
         FROM game_results
         WHERE league_id = $1
           AND status = 'active'
           AND game_date >= $2
           AND game_date <= $3`,
    gameIdFilter
      ? [leagueId, startDate, endDate, gameIdFilter]
      : [leagueId, startDate, endDate],
  );

  const byUser = new Map<
    string,
    { normalizedScore: number; weight: number }[]
  >();
  for (const row of results.rows) {
    const weight = weights.get(row.game_id);
    if (!weight) continue;
    const list = byUser.get(row.user_id) ?? [];
    list.push({ normalizedScore: Number(row.normalized_score), weight });
    byUser.set(row.user_id, list);
  }

  const rows = members.rows.map((member) => {
    const entries = byUser.get(member.user_id) ?? [];
    const participation = participationRate(entries.length, expected);
    return {
      userId: member.user_id,
      displayName: member.display_name,
      score: weightedAverage(entries),
      participation,
      submitted: entries.length,
      expected,
      eligible: participation !== null && participation >= minimum,
    };
  });

  rows.sort((a, b) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    return (b.score ?? -1) - (a.score ?? -1);
  });

  return { rows, games: gameWeights, range, startDate, endDate };
}

/**
 * Active members with participation % / eligibility using the same all-time
 * window and minimum as the overall leaderboard.
 */
export async function leagueMembersWithParticipation(
  userId: string,
  leagueId: string,
): Promise<MemberWithParticipation[]> {
  const [members, board] = await Promise.all([
    listMembers(userId, leagueId),
    leagueLeaderboard(userId, leagueId, { range: "all" }),
  ]);
  const byUser = new Map(board.rows.map((row) => [row.userId, row]));
  return members.map((member) => {
    const stats = byUser.get(member.userId);
    return {
      ...member,
      participation: stats?.participation ?? null,
      eligible: stats?.eligible ?? false,
      submitted: stats?.submitted ?? 0,
      expected: stats?.expected ?? 0,
    };
  });
}
