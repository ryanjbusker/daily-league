import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { Pool } from "pg";
import {
  authenticateApiToken,
  createApiToken,
  hashApiToken,
  listApiTokens,
  revokeApiToken,
} from "@/lib/api-tokens/tokens";
import { createLeagueForOwner } from "@/lib/leagues/service";
import { ingestMessage } from "@/lib/ingest/service";
import { undoOwnResult } from "@/lib/results/service";

const databaseUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://daily_league:local-dev-only@127.0.0.1:55432/daily_league_migrate";

process.env.DATABASE_URL = databaseUrl;

const pool = new Pool({ connectionString: databaseUrl, max: 2 });

async function insertUser(id: string, email: string, name: string) {
  await pool.query(
    `INSERT INTO "user" (id, name, email, email_verified, created_at, updated_at)
     VALUES ($1, $2, $3, false, now(), now())`,
    [id, name, email],
  );
  await pool.query(
    `INSERT INTO profiles (user_id, username, display_name)
     VALUES ($1, $2, $3)`,
    [id, `${id}-name`, name],
  );
}

async function reset() {
  await pool.query("DELETE FROM ingest_messages");
  await pool.query("DELETE FROM api_tokens");
  await pool.query("DELETE FROM linked_identities");
  await pool.query("DELETE FROM result_score_history");
  await pool.query("DELETE FROM score_corrections");
  await pool.query("DELETE FROM game_results");
  await pool.query("DELETE FROM league_games");
  await pool.query(
    `DELETE FROM scoring_configs
     WHERE game_id IN (SELECT id FROM games WHERE league_id IS NOT NULL)`,
  );
  await pool.query(
    `DELETE FROM scoring_configs
     WHERE version > 1
       AND game_id IN (SELECT id FROM games WHERE league_id IS NULL)`,
  );
  await pool.query("DELETE FROM games WHERE league_id IS NOT NULL");
  await pool.query("DELETE FROM league_members");
  await pool.query("DELETE FROM leagues");
  await pool.query("DELETE FROM profiles");
  await pool.query('DELETE FROM "user"');
}

const hasDatabase = await pool
  .query("SELECT 1")
  .then(async () => {
    const col = await pool.query(
      `SELECT 1 FROM information_schema.tables WHERE table_name = 'api_tokens'`,
    );
    return (col.rowCount ?? 0) > 0;
  })
  .catch(() => false);

describe.skipIf(!hasDatabase)("api tokens + extension ingest", () => {
  beforeEach(async () => {
    await reset();
  });

  afterAll(async () => {
    await pool.end();
  });

  it("issues a hashed token, authenticates ingest scope, and revokes", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    const { token, row } = await createApiToken("owner-1", "Ext");
    expect(token.startsWith("dl_")).toBe(true);

    const stored = await pool.query<{ token_hash: string }>(
      "SELECT token_hash FROM api_tokens WHERE id = $1",
      [row.id],
    );
    expect(stored.rows[0].token_hash).toBe(hashApiToken(token));
    expect(stored.rows[0].token_hash).not.toBe(token);

    const auth = await authenticateApiToken(`Bearer ${token}`, "ingest");
    expect(auth).toEqual({ userId: "owner-1", tokenId: row.id });

    await revokeApiToken("owner-1", row.id);
    expect(await authenticateApiToken(`Bearer ${token}`)).toBeNull();
    const listed = await listApiTokens("owner-1");
    expect(listed[0].revokedAt).toBeTruthy();
  });

  it("submits via extension channel and supports undo", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    const leagueId = await createLeagueForOwner("owner-1", "Token League");
    const { token } = await createApiToken("owner-1", "Ext");
    const auth = await authenticateApiToken(`Bearer ${token}`);
    expect(auth?.userId).toBe("owner-1");

    const result = await ingestMessage({
      channel: "extension",
      userId: auth!.userId,
      leagueId,
      text: "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟",
    });
    expect(result.createdResultIds).toHaveLength(1);

    const undone = await undoOwnResult({
      userId: "owner-1",
      resultId: result.createdResultIds[0],
    });
    expect(undone.voided).toBe(true);

    const active = await pool.query(
      `SELECT 1 FROM game_results WHERE id = $1 AND status = 'active'`,
      [result.createdResultIds[0]],
    );
    expect(active.rowCount).toBe(0);
  });

  it("rejects requests without a bearer token", async () => {
    expect(await authenticateApiToken(null)).toBeNull();
    expect(await authenticateApiToken("Bearer nope")).toBeNull();
  });
});
