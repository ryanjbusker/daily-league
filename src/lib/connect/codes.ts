import "server-only";

import { createHash, randomBytes } from "node:crypto";

import {
  hashApiToken,
  mintApiTokenSecret,
  tokenPrefixOf,
} from "@/lib/api-tokens/hash";
import {
  INGEST_SCOPE,
  READ_SCOPE,
  type ApiTokenScope,
} from "@/lib/api-tokens/tokens";
import { getPool } from "@/lib/db/client";
import { LeagueError } from "@/lib/leagues/service";

export const CONNECT_CODE_TTL_MS = 5 * 60 * 1000;

export type DeviceConnectClient = "iphone" | "extension";

const ALLOWED_APP_REDIRECTS = new Set(["dailyleague://auth"]);

export function hashConnectCode(code: string): string {
  return createHash("sha256").update(code, "utf8").digest("hex");
}

export function mintConnectCodeSecret(): string {
  return `dlc_${randomBytes(24).toString("base64url")}`;
}

export function isAllowedAppRedirect(
  redirectUri: string | null | undefined,
): boolean {
  if (!redirectUri) return false;
  const trimmed = redirectUri.trim();
  if (ALLOWED_APP_REDIRECTS.has(trimmed)) return true;
  try {
    const url = new URL(trimmed);
    const normalized = `${url.protocol}//${url.host}${url.pathname}`.replace(
      /\/$/,
      "",
    );
    return ALLOWED_APP_REDIRECTS.has(normalized);
  } catch {
    return false;
  }
}

export function safeInternalNext(
  next: string | null | undefined,
): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  // Only inspect the path (before ?/#) so encoded redirect query values are OK.
  const pathOnly = next.split(/[?#]/, 1)[0] ?? next;
  if (pathOnly.includes("://")) return null;
  return next;
}

export async function createDeviceConnectCode(input: {
  userId: string;
  client: DeviceConnectClient;
  tokenName?: string;
  scopes?: ApiTokenScope[];
  redirectUri?: string | null;
  ttlMs?: number;
}): Promise<{ code: string; expiresAt: Date }> {
  const tokenName =
    input.tokenName?.trim() ||
    (input.client === "iphone" ? "iPhone" : "Chrome extension");
  const scopes =
    input.scopes && input.scopes.length > 0
      ? input.scopes
      : [INGEST_SCOPE, READ_SCOPE];
  if (input.redirectUri && !isAllowedAppRedirect(input.redirectUri)) {
    throw new LeagueError("Invalid redirect URI");
  }

  const code = mintConnectCodeSecret();
  const expiresAt = new Date(Date.now() + (input.ttlMs ?? CONNECT_CODE_TTL_MS));

  await getPool().query(
    `INSERT INTO device_connect_codes
       (code_hash, user_id, client, token_name, scopes, redirect_uri, expires_at)
     VALUES ($1, $2, $3, $4, $5::text[], $6, $7)`,
    [
      hashConnectCode(code),
      input.userId,
      input.client,
      tokenName,
      scopes,
      input.redirectUri ?? null,
      expiresAt.toISOString(),
    ],
  );

  return { code, expiresAt };
}

/**
 * Consume a one-time connect code and mint a personal API token for that user.
 * Codes expire, are single-use, and always create a token owned by the code's user.
 */
export async function exchangeDeviceConnectCode(code: string): Promise<{
  token: string;
  tokenId: string;
  tokenPrefix: string;
  userId: string;
  client: string;
}> {
  const trimmed = code.trim();
  if (!trimmed) throw new LeagueError("Missing connect code");

  const hash = hashConnectCode(trimmed);
  const token = mintApiTokenSecret();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const found = await client.query<{
      id: string;
      userId: string;
      client: string;
      tokenName: string;
      scopes: string[];
      expiresAt: Date;
      consumedAt: Date | null;
    }>(
      `SELECT
         id,
         user_id AS "userId",
         client,
         token_name AS "tokenName",
         scopes,
         expires_at AS "expiresAt",
         consumed_at AS "consumedAt"
       FROM device_connect_codes
       WHERE code_hash = $1
       FOR UPDATE`,
      [hash],
    );
    const row = found.rows[0];
    if (!row) {
      throw new LeagueError("Invalid or expired connect code");
    }
    if (row.consumedAt) {
      throw new LeagueError("Connect code already used");
    }
    if (new Date(row.expiresAt).getTime() <= Date.now()) {
      throw new LeagueError("Connect code expired");
    }

    const scopes = row.scopes.filter(
      (scope): scope is ApiTokenScope =>
        scope === INGEST_SCOPE || scope === READ_SCOPE,
    );
    const effectiveScopes =
      scopes.length > 0 ? scopes : [INGEST_SCOPE, READ_SCOPE];

    const inserted = await client.query<{
      id: string;
      tokenPrefix: string;
    }>(
      `INSERT INTO api_tokens (user_id, name, token_prefix, token_hash, scopes)
       VALUES ($1, $2, $3, $4, $5::text[])
       RETURNING id, token_prefix AS "tokenPrefix"`,
      [
        row.userId,
        row.tokenName,
        tokenPrefixOf(token),
        hashApiToken(token),
        effectiveScopes,
      ],
    );

    const consumed = await client.query(
      `UPDATE device_connect_codes
       SET consumed_at = now()
       WHERE id = $1 AND consumed_at IS NULL
       RETURNING id`,
      [row.id],
    );
    if ((consumed.rowCount ?? 0) === 0) {
      throw new LeagueError("Connect code already used");
    }

    await client.query("COMMIT");
    return {
      token,
      tokenId: inserted.rows[0].id,
      tokenPrefix: inserted.rows[0].tokenPrefix,
      userId: row.userId,
      client: row.client,
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
