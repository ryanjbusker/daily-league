import "server-only";

import { getPool } from "@/lib/db/client";
import {
  inputKindForScoringKind,
  scoringKindFromConfig,
} from "@/lib/games/scoring-kind";
import { createInviteCode } from "@/lib/ids";
import { scoringConfigFromRow } from "@/lib/scoring/from-row";
import type { ScoringParams } from "@/lib/scoring/types";

export type LeagueRole = "owner" | "admin" | "member";

export class LeagueError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LeagueError";
  }
}

export interface LeagueDetail {
  id: string;
  name: string;
  ownerUserId: string;
  inviteCode: string;
  role: LeagueRole;
  createdAt: string;
}

export interface MemberRow {
  userId: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  role: LeagueRole;
  joinedAt: string;
}

export interface MemberWithParticipation extends MemberRow {
  participation: number | null;
  eligible: boolean;
  submitted: number;
  expected: number;
}

export interface LeagueGameRow {
  gameId: string;
  slug: string;
  name: string;
  description: string;
  url: string | null;
  inputKind: "number" | "decimal" | "time" | "percent";
  active: boolean;
  weight: string;
  formulaVersion: number;
  scoringKind: string;
}

const DEFAULT_SETTINGS = {
  participationMinimum: 0.5,
  gameDateTimeZone: "America/Chicago",
  dailyPuzzlesOnly: true,
};

async function membership(userId: string, leagueId: string) {
  const result = await getPool().query<{ role: LeagueRole; status: string }>(
    `SELECT role, status FROM league_members
     WHERE user_id = $1 AND league_id = $2`,
    [userId, leagueId],
  );
  return result.rows[0] ?? null;
}

export async function requireMembership(userId: string, leagueId: string) {
  const row = await membership(userId, leagueId);
  if (!row || row.status !== "active") {
    throw new LeagueError("You are not a member of that league");
  }
  return row;
}

export function canManageLeague(role: LeagueRole): boolean {
  return role === "owner" || role === "admin";
}

async function enableAllGames(
  client: { query: (sql: string, params: unknown[]) => Promise<unknown> },
  leagueId: string,
): Promise<void> {
  await client.query(
    `INSERT INTO league_games (league_id, game_id, scoring_config_id, weight, active)
     SELECT $1, games.id, scoring_configs.id, 1, true
     FROM games
     JOIN scoring_configs
       ON scoring_configs.game_id = games.id
      AND scoring_configs.version = 1
     WHERE games.active = true
       AND games.league_id IS NULL
     ON CONFLICT (league_id, game_id) DO NOTHING`,
    [leagueId],
  );
}

export async function createLeagueForOwner(
  userId: string,
  name: string,
): Promise<string> {
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 60) {
    throw new LeagueError("League name must be between 2 and 60 characters");
  }

  const pool = getPool();
  const duplicate = await pool.query<{ id: string }>(
    `SELECT leagues.id
     FROM league_members
     JOIN leagues ON leagues.id = league_members.league_id
     WHERE league_members.user_id = $1
       AND league_members.status = 'active'
       AND lower(leagues.name) = lower($2)
     LIMIT 1`,
    [userId, trimmed],
  );
  if (duplicate.rows[0]) {
    throw new LeagueError("You already belong to a league with that name");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const league = await client.query<{ id: string }>(
      `INSERT INTO leagues (name, owner_user_id, invite_code, settings)
       VALUES ($1, $2, $3, $4::jsonb)
       RETURNING id`,
      [trimmed, userId, createInviteCode(), JSON.stringify(DEFAULT_SETTINGS)],
    );
    const leagueId = league.rows[0].id;
    await client.query(
      `INSERT INTO league_members (league_id, user_id, role, status)
       VALUES ($1, $2, 'owner', 'active')`,
      [leagueId, userId],
    );
    await enableAllGames(client, leagueId);
    await client.query("COMMIT");
    return leagueId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/** Create the first league for the bootstrap owner, once. */
export async function ensureBootstrapLeague(userId: string): Promise<string | null> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(804221)");
    const existing = await client.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM leagues",
    );
    if (Number(existing.rows[0]?.count ?? "0") > 0) {
      await client.query("COMMIT");
      return null;
    }
    const league = await client.query<{ id: string }>(
      `INSERT INTO leagues (name, owner_user_id, invite_code, settings)
       VALUES ('Daily League', $1, $2, $3::jsonb)
       RETURNING id`,
      [userId, createInviteCode(), JSON.stringify(DEFAULT_SETTINGS)],
    );
    const leagueId = league.rows[0].id;
    await client.query(
      `INSERT INTO league_members (league_id, user_id, role, status)
       VALUES ($1, $2, 'owner', 'active')`,
      [leagueId, userId],
    );
    await enableAllGames(client, leagueId);
    await client.query("COMMIT");
    return leagueId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function joinLeagueByInvite(
  userId: string,
  inviteCode: string,
): Promise<string> {
  const code = inviteCode.trim();
  if (!code) throw new LeagueError("Enter an invite code");

  const pool = getPool();
  const league = await pool.query<{ id: string }>(
    "SELECT id FROM leagues WHERE invite_code = $1",
    [code],
  );
  const leagueId = league.rows[0]?.id;
  if (!leagueId) throw new LeagueError("That invite code is not valid");

  await pool.query(
    `INSERT INTO league_members (league_id, user_id, role, status)
     VALUES ($1, $2, 'member', 'active')
     ON CONFLICT (league_id, user_id)
     DO UPDATE SET status = 'active', updated_at = now()`,
    [leagueId, userId],
  );
  return leagueId;
}

export async function listLeagues(userId: string): Promise<LeagueDetail[]> {
  const result = await getPool().query<LeagueDetail>(
    `SELECT
       leagues.id,
       leagues.name,
       leagues.owner_user_id AS "ownerUserId",
       leagues.invite_code AS "inviteCode",
       league_members.role,
       leagues.created_at::text AS "createdAt"
     FROM league_members
     JOIN leagues ON leagues.id = league_members.league_id
     WHERE league_members.user_id = $1
       AND league_members.status = 'active'
     ORDER BY leagues.name`,
    [userId],
  );
  return result.rows;
}

export async function getLeague(
  userId: string,
  leagueId: string,
): Promise<LeagueDetail> {
  const member = await requireMembership(userId, leagueId);
  const result = await getPool().query<LeagueDetail>(
    `SELECT
       id,
       name,
       owner_user_id AS "ownerUserId",
       invite_code AS "inviteCode",
       $2::text AS role,
       created_at::text AS "createdAt"
     FROM leagues
     WHERE id = $1`,
    [leagueId, member.role],
  );
  const league = result.rows[0];
  if (!league) throw new LeagueError("League not found");
  return league;
}

export async function listMembers(
  userId: string,
  leagueId: string,
): Promise<MemberRow[]> {
  await requireMembership(userId, leagueId);
  const result = await getPool().query<MemberRow>(
    `SELECT
       league_members.user_id AS "userId",
       profiles.display_name AS "displayName",
       profiles.username,
       profiles.avatar_url AS "avatarUrl",
       league_members.role,
       league_members.joined_at::text AS "joinedAt"
     FROM league_members
     JOIN profiles ON profiles.user_id = league_members.user_id
     WHERE league_members.league_id = $1
       AND league_members.status = 'active'
     ORDER BY profiles.display_name`,
    [leagueId],
  );
  return result.rows;
}

export async function listLeagueGames(
  userId: string,
  leagueId: string,
): Promise<LeagueGameRow[]> {
  await requireMembership(userId, leagueId);
  const result = await getPool().query<{
    gameId: string;
    slug: string;
    name: string;
    description: string;
    url: string | null;
    inputKind: LeagueGameRow["inputKind"];
    active: boolean;
    weight: string;
    formulaVersion: number;
    formulaType: string;
    direction: string;
    minRaw: string;
    maxRaw: string;
    params: ScoringParams | null;
  }>(
    `SELECT
       games.id AS "gameId",
       games.slug,
       games.name,
       games.description,
       games.url,
       games.input_kind AS "inputKind",
       league_games.active,
       league_games.weight::text AS weight,
       scoring_configs.version AS "formulaVersion",
       scoring_configs.formula_type AS "formulaType",
       scoring_configs.direction,
       scoring_configs.min_raw::text AS "minRaw",
       scoring_configs.max_raw::text AS "maxRaw",
       scoring_configs.params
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
       AND (games.league_id IS NULL OR games.league_id = $1)
     ORDER BY games.name`,
    [leagueId],
  );

  return result.rows.map((row) => {
    const config = scoringConfigFromRow({
      version: row.formulaVersion,
      formula_type: row.formulaType,
      direction: row.direction,
      min_raw: row.minRaw,
      max_raw: row.maxRaw,
      params: row.params,
    });
    const scoringKind = scoringKindFromConfig(config);
    return {
      gameId: row.gameId,
      slug: row.slug,
      name: row.name,
      description: row.description,
      url: row.url,
      inputKind: inputKindForScoringKind(scoringKind),
      active: row.active,
      weight: row.weight,
      formulaVersion: row.formulaVersion,
      scoringKind,
    };
  });
}

export async function setLeagueGameActive(
  userId: string,
  leagueId: string,
  gameId: string,
  active: boolean,
): Promise<void> {
  const member = await requireMembership(userId, leagueId);
  if (!canManageLeague(member.role)) {
    throw new LeagueError("Only an owner or admin can change league games");
  }
  if (!active) {
    const activeCount = await getPool().query<{ count: string }>(
      `SELECT count(*)::text AS count
       FROM league_games
       WHERE league_id = $1 AND active = true AND game_id <> $2`,
      [leagueId, gameId],
    );
    if (Number(activeCount.rows[0]?.count ?? "0") === 0) {
      throw new LeagueError("A league must keep at least one game enabled");
    }
  }
  await getPool().query(
    `UPDATE league_games
     SET active = $3, updated_at = now()
     WHERE league_id = $1 AND game_id = $2`,
    [leagueId, gameId, active],
  );
}

export async function setMemberRole(
  actorId: string,
  leagueId: string,
  targetUserId: string,
  role: "admin" | "member",
): Promise<void> {
  const actor = await requireMembership(actorId, leagueId);
  if (actor.role !== "owner") {
    throw new LeagueError("Only the league owner can change roles");
  }
  const target = await membership(targetUserId, leagueId);
  if (!target || target.status !== "active") {
    throw new LeagueError("That player is not in this league");
  }
  if (target.role === "owner") {
    throw new LeagueError("The owner role cannot be changed");
  }
  await getPool().query(
    `UPDATE league_members
     SET role = $3, updated_at = now()
     WHERE league_id = $1 AND user_id = $2`,
    [leagueId, targetUserId, role],
  );
}

export async function updateAvatarUrl(
  userId: string,
  avatarUrl: string,
): Promise<void> {
  const trimmed = avatarUrl.trim();
  if (trimmed && !/^https:\/\//i.test(trimmed)) {
    throw new LeagueError("Avatar URL must start with https://");
  }
  await getPool().query(
    `UPDATE profiles
     SET avatar_url = $2, updated_at = now()
     WHERE user_id = $1`,
    [userId, trimmed || null],
  );
}

/**
 * Leave a league. Membership becomes inactive; historical results stay.
 * The last owner/manager cannot leave until someone else can manage.
 */
export async function leaveLeague(
  userId: string,
  leagueId: string,
): Promise<void> {
  const member = await requireMembership(userId, leagueId);
  if (canManageLeague(member.role)) {
    const managers = await getPool().query<{ count: string }>(
      `SELECT count(*)::text AS count
       FROM league_members
       WHERE league_id = $1
         AND status = 'active'
         AND role IN ('owner', 'admin')`,
      [leagueId],
    );
    if (Number(managers.rows[0]?.count ?? "0") <= 1) {
      throw new LeagueError(
        "Transfer ownership or make someone a manager first",
      );
    }
  }
  // Owner role can't be reassigned via setMemberRole — keep owners from leaving
  // even when other admins exist until ownership transfer exists.
  if (member.role === "owner") {
    throw new LeagueError(
      "Transfer ownership or make someone a manager first",
    );
  }
  await getPool().query(
    `UPDATE league_members
     SET status = 'left', updated_at = now()
     WHERE league_id = $1 AND user_id = $2`,
    [leagueId, userId],
  );
}

/** Leagues (among the user's) where this catalog game is currently enabled. */
export async function listLeaguesWithGameEnabled(
  userId: string,
  gameId: string,
): Promise<LeagueDetail[]> {
  const result = await getPool().query<LeagueDetail>(
    `SELECT
       leagues.id,
       leagues.name,
       leagues.owner_user_id AS "ownerUserId",
       leagues.invite_code AS "inviteCode",
       league_members.role,
       leagues.created_at::text AS "createdAt"
     FROM league_members
     JOIN leagues ON leagues.id = league_members.league_id
     JOIN league_games
       ON league_games.league_id = leagues.id
      AND league_games.game_id = $2
      AND league_games.active = true
     WHERE league_members.user_id = $1
       AND league_members.status = 'active'
     ORDER BY leagues.name`,
    [userId, gameId],
  );
  return result.rows;
}
