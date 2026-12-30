import "server-only";

import { getPool } from "@/lib/db/client";
import {
  canManageLeague,
  LeagueError,
  requireMembership,
} from "@/lib/leagues/service";
import type { IdentityKind } from "@/lib/ingest/types";

export interface LinkedIdentityRow {
  id: string;
  userId: string;
  kind: IdentityKind;
  value: string;
  verifiedAt: string | null;
  verifiedBy: string | null;
}

function normalizeValue(kind: IdentityKind, value: string): string {
  const trimmed = value.trim();
  if (!trimmed) throw new LeagueError("Identity value is required");
  if (kind === "email") return trimmed.toLowerCase();
  if (kind === "phone") {
    const digits = trimmed.replace(/[^\d+]/g, "");
    if (digits.length < 8) throw new LeagueError("Phone number looks too short");
    return digits;
  }
  return trimmed;
}

export async function listIdentitiesForUser(
  userId: string,
): Promise<LinkedIdentityRow[]> {
  const result = await getPool().query<LinkedIdentityRow>(
    `SELECT
       id,
       user_id AS "userId",
       kind,
       value,
       verified_at::text AS "verifiedAt",
       verified_by AS "verifiedBy"
     FROM linked_identities
     WHERE user_id = $1
     ORDER BY kind, value`,
    [userId],
  );
  return result.rows;
}

export async function linkIdentity(
  userId: string,
  kind: IdentityKind,
  value: string,
): Promise<LinkedIdentityRow> {
  const normalized = normalizeValue(kind, value);
  try {
    const result = await getPool().query<LinkedIdentityRow>(
      `INSERT INTO linked_identities (user_id, kind, value)
       VALUES ($1, $2, $3)
       RETURNING
         id,
         user_id AS "userId",
         kind,
         value,
         verified_at::text AS "verifiedAt",
         verified_by AS "verifiedBy"`,
      [userId, kind, normalized],
    );
    return result.rows[0];
  } catch (error) {
    if (
      typeof error === "object" &&
      error &&
      "code" in error &&
      error.code === "23505"
    ) {
      throw new LeagueError("That identity is already linked to an account");
    }
    throw error;
  }
}

export async function unlinkIdentity(
  userId: string,
  identityId: string,
): Promise<void> {
  const result = await getPool().query(
    `DELETE FROM linked_identities WHERE id = $1 AND user_id = $2`,
    [identityId, userId],
  );
  if (result.rowCount === 0) {
    throw new LeagueError("Identity not found");
  }
}

export async function findUserIdByIdentity(
  kind: IdentityKind,
  value: string,
): Promise<string | null> {
  const normalized = normalizeValue(kind, value);
  const result = await getPool().query<{ user_id: string }>(
    `SELECT user_id
     FROM linked_identities
     WHERE kind = $1 AND lower(value) = lower($2)
     LIMIT 1`,
    [kind, normalized],
  );
  return result.rows[0]?.user_id ?? null;
}

/** Owner/admin confirms an identity for a league member. */
export async function verifyIdentityAsManager(
  actorId: string,
  leagueId: string,
  identityId: string,
): Promise<void> {
  const member = await requireMembership(actorId, leagueId);
  if (!canManageLeague(member.role)) {
    throw new LeagueError("Only an owner or admin can verify identities");
  }
  const identity = await getPool().query<{ user_id: string }>(
    `SELECT user_id FROM linked_identities WHERE id = $1`,
    [identityId],
  );
  const row = identity.rows[0];
  if (!row) throw new LeagueError("Identity not found");
  await requireMembership(row.user_id, leagueId);
  await getPool().query(
    `UPDATE linked_identities
     SET verified_at = now(), verified_by = $2, updated_at = now()
     WHERE id = $1`,
    [identityId, actorId],
  );
}

export async function listLeagueMemberIdentities(
  actorId: string,
  leagueId: string,
): Promise<Array<LinkedIdentityRow & { displayName: string }>> {
  const member = await requireMembership(actorId, leagueId);
  if (!canManageLeague(member.role)) {
    throw new LeagueError("Only an owner or admin can list member identities");
  }
  const result = await getPool().query<LinkedIdentityRow & { displayName: string }>(
    `SELECT
       linked_identities.id,
       linked_identities.user_id AS "userId",
       linked_identities.kind,
       linked_identities.value,
       linked_identities.verified_at::text AS "verifiedAt",
       linked_identities.verified_by AS "verifiedBy",
       profiles.display_name AS "displayName"
     FROM linked_identities
     JOIN league_members
       ON league_members.user_id = linked_identities.user_id
      AND league_members.league_id = $1
      AND league_members.status = 'active'
     JOIN profiles ON profiles.user_id = linked_identities.user_id
     ORDER BY profiles.display_name, linked_identities.kind`,
    [leagueId],
  );
  return result.rows;
}
