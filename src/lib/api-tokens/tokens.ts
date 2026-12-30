import "server-only";

import {
  hashApiToken,
  mintApiTokenSecret,
  tokenPrefixOf,
} from "@/lib/api-tokens/hash";
import { getPool } from "@/lib/db/client";
import { LeagueError } from "@/lib/leagues/service";

export const INGEST_SCOPE = "ingest" as const;
export const READ_SCOPE = "read" as const;
export type ApiTokenScope = typeof INGEST_SCOPE | typeof READ_SCOPE;

/** Scopes accepted by mobile/read APIs. Existing ingest-only tokens still work. */
export const READ_OR_INGEST_SCOPES: ApiTokenScope[] = [READ_SCOPE, INGEST_SCOPE];

export {
  hashApiToken,
  mintApiTokenSecret,
  tokenPrefixOf,
};

export interface ApiTokenRow {
  id: string;
  userId: string;
  name: string;
  tokenPrefix: string;
  scopes: string[];
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export async function createApiToken(
  userId: string,
  name: string,
  scopes: ApiTokenScope[] = [INGEST_SCOPE],
): Promise<{ token: string; row: ApiTokenRow }> {
  const trimmed = name.trim() || "Chrome extension";
  if (trimmed.length > 80) throw new LeagueError("Token name is too long");
  if (scopes.length === 0) throw new LeagueError("At least one scope is required");

  const token = mintApiTokenSecret();
  const result = await getPool().query<ApiTokenRow>(
    `INSERT INTO api_tokens (user_id, name, token_prefix, token_hash, scopes)
     VALUES ($1, $2, $3, $4, $5::text[])
     RETURNING
       id,
       user_id AS "userId",
       name,
       token_prefix AS "tokenPrefix",
       scopes,
       last_used_at::text AS "lastUsedAt",
       revoked_at::text AS "revokedAt",
       created_at::text AS "createdAt"`,
    [userId, trimmed, tokenPrefixOf(token), hashApiToken(token), scopes],
  );
  return { token, row: result.rows[0] };
}

export async function listApiTokens(userId: string): Promise<ApiTokenRow[]> {
  const result = await getPool().query<ApiTokenRow>(
    `SELECT
       id,
       user_id AS "userId",
       name,
       token_prefix AS "tokenPrefix",
       scopes,
       last_used_at::text AS "lastUsedAt",
       revoked_at::text AS "revokedAt",
       created_at::text AS "createdAt"
     FROM api_tokens
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId],
  );
  return result.rows;
}

export async function revokeApiToken(
  userId: string,
  tokenId: string,
): Promise<void> {
  const result = await getPool().query(
    `UPDATE api_tokens
     SET revoked_at = now(), updated_at = now()
     WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL`,
    [tokenId, userId],
  );
  if (result.rowCount === 0) {
    throw new LeagueError("Token not found or already revoked");
  }
}

export async function authenticateApiToken(
  authorizationHeader: string | null,
  requiredScope: ApiTokenScope | ApiTokenScope[] = INGEST_SCOPE,
): Promise<{ userId: string; tokenId: string } | null> {
  if (!authorizationHeader) return null;
  const match = authorizationHeader.trim().match(/^Bearer\s+(\S+)$/i);
  if (!match) return null;
  const token = match[1];
  if (!token.startsWith("dl_")) return null;

  const hash = hashApiToken(token);
  const result = await getPool().query<{
    id: string;
    userId: string;
    scopes: string[];
  }>(
    `SELECT id, user_id AS "userId", scopes
     FROM api_tokens
     WHERE token_hash = $1 AND revoked_at IS NULL
     LIMIT 1`,
    [hash],
  );
  const row = result.rows[0];
  if (!row) return null;
  const required = Array.isArray(requiredScope)
    ? requiredScope
    : [requiredScope];
  if (!required.some((scope) => row.scopes.includes(scope))) return null;

  await getPool().query(
    `UPDATE api_tokens SET last_used_at = now(), updated_at = now() WHERE id = $1`,
    [row.id],
  );
  return { userId: row.userId, tokenId: row.id };
}
