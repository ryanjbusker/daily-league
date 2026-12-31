import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { Pool } from "pg";
import { linkIdentity } from "@/lib/ingest/identities";
import { ingestMessage } from "@/lib/ingest/service";
import { createLeagueForOwner } from "@/lib/leagues/service";
import { leagueGameDate } from "@/lib/results/game-date";
import { submitResult } from "@/lib/results/service";

/** Fixed instant so league game day stays stable under America/Chicago. */
const SHARE_AT = new Date("2026-12-08T18:00:00.000Z");
const SHARE_GAME_DATE = leagueGameDate(SHARE_AT);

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
  await pool.query("DELETE FROM signup_invites");
  await pool.query("DELETE FROM ingest_messages");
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
      `SELECT 1 FROM information_schema.tables WHERE table_name = 'ingest_messages'`,
    );
    return (col.rowCount ?? 0) > 0;
  })
  .catch(() => false);

describe.skipIf(!hasDatabase)("ingest service", () => {
  beforeEach(async () => {
    await reset();
  });

  afterAll(async () => {
    await pool.end();
  });

  it("ingests a multi-paste for a known user and records audit rows", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    const leagueId = await createLeagueForOwner("owner-1", "Ingest League");

    const text = `Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟

www.maptap.gg June 18
100🎯 90🎉 97🔥 85🌟 63🤨
Final score: 828`;

    const result = await ingestMessage({
      channel: "web",
      userId: "owner-1",
      leagueId,
      text,
      receivedAt: new Date("2026-06-18T18:00:00Z"),
    });

    expect(result.createdResultIds.length).toBe(2);
    expect(result.status).toBe("submitted");
    expect(result.items.map((item) => item.parsed.gameSlug).sort()).toEqual([
      "krillion",
      "maptap",
    ]);

    const audit = await pool.query(
      "SELECT status, cardinality(created_result_ids) AS n FROM ingest_messages WHERE id = $1",
      [result.ingestMessageId],
    );
    expect(audit.rows[0].status).toBe("submitted");
    expect(Number(audit.rows[0].n)).toBe(2);
  });

  it("marks duplicates without dropping the audit message", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    const leagueId = await createLeagueForOwner("owner-1", "Dup League");
    const games = await pool.query<{ id: string }>(
      `SELECT games.id FROM league_games
       JOIN games ON games.id = league_games.game_id
       WHERE league_games.league_id = $1 AND games.slug = 'krillion'`,
      [leagueId],
    );
    await submitResult({
      userId: "owner-1",
      leagueId,
      gameId: games.rows[0].id,
      gameDate: SHARE_GAME_DATE,
      rawScore: 375,
    });

    const result = await ingestMessage({
      channel: "imessage",
      userId: "owner-1",
      leagueId,
      text: "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟",
      receivedAt: SHARE_AT,
    });
    expect(result.createdResultIds).toHaveLength(0);
    expect(result.items[0].status).toBe("duplicate");
    expect(result.status).toBe("needs_review");
    expect(result.errorMessage).toMatch(/Already submitted in/i);
  });

  it("records unknown senders as needs_review", async () => {
    const result = await ingestMessage({
      channel: "imessage",
      sender: { kind: "phone", value: "+15550001111" },
      text: "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟",
    });
    expect(result.status).toBe("needs_review");
    expect(result.errorMessage).toMatch(/Unknown sender/i);
  });

  it("resolves sender via linked identity", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    const leagueId = await createLeagueForOwner("owner-1", "Phone League");
    await linkIdentity("owner-1", "phone", "+15551234567");

    const result = await ingestMessage({
      channel: "imessage",
      sender: { kind: "phone", value: "+15551234567" },
      leagueId,
      text: "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟",
    });
    expect(result.createdResultIds).toHaveLength(1);
  });

  it("does not let a non-member submit into another league", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    await insertUser("outsider-1", "out@example.test", "Out");
    const leagueId = await createLeagueForOwner("owner-1", "Private");
    await createLeagueForOwner("outsider-1", "Other");

    const result = await ingestMessage({
      channel: "web",
      userId: "outsider-1",
      leagueId,
      text: "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟",
    });
    expect(result.status).toBe("needs_review");
    expect(result.errorMessage).toMatch(/not in a league/i);
  });

  it("submits a share with no leagueId when the player belongs to one league", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    const leagueId = await createLeagueForOwner("owner-1", "Only League");

    const result = await ingestMessage({
      channel: "ios",
      userId: "owner-1",
      text: "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟",
    });
    expect(result.status).toBe("submitted");
    expect(result.createdResultIds).toHaveLength(1);

    const stored = await pool.query<{ league_id: string }>(
      "SELECT league_id FROM game_results WHERE id = $1",
      [result.createdResultIds[0]],
    );
    expect(stored.rows[0].league_id).toBe(leagueId);
  });

  it("asks the player to join a league when the account has none", async () => {
    await insertUser("loner-1", "loner@example.test", "Loner");

    const result = await ingestMessage({
      channel: "ios",
      userId: "loner-1",
      text: "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟",
    });
    expect(result.status).toBe("needs_review");
    expect(result.errorMessage).toMatch(/not in a league/i);
  });

  it("records one share in every league when the player belongs to several", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    const alphaId = await createLeagueForOwner("owner-1", "Alpha League");
    const zuluId = await createLeagueForOwner("owner-1", "Zulu League");

    const shared = await ingestMessage({
      channel: "ios",
      userId: "owner-1",
      text: "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟",
    });
    expect(shared.status).toBe("submitted");
    expect(shared.createdResultIds).toHaveLength(2);

    const stored = await pool.query<{ league_id: string }>(
      `SELECT league_id FROM game_results
       WHERE id = ANY($1::uuid[])
       ORDER BY league_id`,
      [shared.createdResultIds],
    );
    expect(stored.rows.map((row) => row.league_id).sort()).toEqual(
      [alphaId, zuluId].sort(),
    );

    // Legacy leagueId alone no longer restricts — still lands in every league.
    const legacy = await ingestMessage({
      channel: "web",
      userId: "owner-1",
      leagueId: zuluId,
      text: "Krillion #147 🦐 400  🦑🏮🐟🌟🫧🦑🐟",
    });
    expect(legacy.status).toBe("submitted");
    expect(legacy.createdResultIds).toHaveLength(2);

    // leagueIds filters to an intentional subset.
    const explicit = await ingestMessage({
      channel: "web",
      userId: "owner-1",
      leagueIds: [zuluId],
      text: "Krillion #148 🦐 410  🦑🏮🐟🌟🫧🦑🐟",
    });
    expect(explicit.status).toBe("submitted");
    expect(explicit.createdResultIds).toHaveLength(1);
    const explicitLeague = await pool.query<{ league_id: string }>(
      "SELECT league_id FROM game_results WHERE id = $1",
      [explicit.createdResultIds[0]],
    );
    expect(explicitLeague.rows[0].league_id).toBe(zuluId);
  });

  it("treats a multi-league retry as partial success when one league already has the score", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    const alphaId = await createLeagueForOwner("owner-1", "Alpha League");
    const zuluId = await createLeagueForOwner("owner-1", "Zulu League");
    const games = await pool.query<{ id: string }>(
      `SELECT games.id FROM league_games
       JOIN games ON games.id = league_games.game_id
       WHERE league_games.league_id = $1 AND games.slug = 'krillion'`,
      [alphaId],
    );
    await submitResult({
      userId: "owner-1",
      leagueId: alphaId,
      gameId: games.rows[0].id,
      gameDate: SHARE_GAME_DATE,
      rawScore: 375,
    });

    const result = await ingestMessage({
      channel: "ios",
      userId: "owner-1",
      text: "Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟",
      receivedAt: SHARE_AT,
    });

    expect(result.status).toBe("submitted");
    expect(result.createdResultIds).toHaveLength(1);
    expect(result.errorMessage).toMatch(/Saved to Zulu League/i);
    expect(result.errorMessage).toMatch(/Already submitted in Alpha League/i);

    const saved = await pool.query<{ league_id: string }>(
      "SELECT league_id FROM game_results WHERE id = $1",
      [result.createdResultIds[0]],
    );
    expect(saved.rows[0].league_id).toBe(zuluId);

    const statuses = result.items
      .map((item) => ({
        leagueId: item.leagueId,
        status: item.status,
        error: item.error,
      }))
      .sort((a, b) => String(a.leagueId).localeCompare(String(b.leagueId)));
    expect(statuses).toEqual(
      [
        {
          leagueId: alphaId,
          status: "duplicate",
          error: "Already submitted in Alpha League",
        },
        {
          leagueId: zuluId,
          status: "ready",
          error: undefined,
        },
      ].sort((a, b) => a.leagueId.localeCompare(b.leagueId)),
    );
  });
});
