import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import {
  createLeagueGame,
  listManagedLeagueGames,
  updateLeagueGame,
} from "@/lib/games/manage";
import { leagueLeaderboard } from "@/lib/leaderboard/service";
import {
  createLeagueForOwner,
  joinLeagueByInvite,
  listLeagueGames,
} from "@/lib/leagues/service";
import { leagueGameDate } from "@/lib/results/game-date";
import { submitResult } from "@/lib/results/service";
import { assertExpectedSchema } from "@/lib/db/schema-health";
import { assertMigrationJournal } from "../../scripts/migration-guard";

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

async function wipePublicSchema() {
  await pool.query(`
    DROP SCHEMA IF EXISTS drizzle CASCADE;
    DROP SCHEMA IF EXISTS app CASCADE;
    DROP SCHEMA public CASCADE;
    CREATE SCHEMA public;
    GRANT ALL ON SCHEMA public TO CURRENT_USER;
    GRANT ALL ON SCHEMA public TO public;
  `);
}

const hasDatabase = await pool
  .query("SELECT 1")
  .then(() => true)
  .catch(() => false);

describe.skipIf(!hasDatabase)("migrations from scratch + configurable games flow", () => {
  beforeAll(async () => {
    assertMigrationJournal("./drizzle");
    await wipePublicSchema();

    const db = drizzle(pool);
    await migrate(db, { migrationsFolder: "./drizzle" });
    await assertExpectedSchema(pool);
  }, 60_000);

  afterAll(async () => {
    await pool.end();
  });

  it("lets an owner create and edit a game, a member submit, and loads board + manage", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    await insertUser("member-1", "member@example.test", "Member");

    const leagueId = await createLeagueForOwner("owner-1", "Migrate League");
    const invite = await pool.query<{ invite_code: string }>(
      "SELECT invite_code FROM leagues WHERE id = $1",
      [leagueId],
    );
    await joinLeagueByInvite("member-1", invite.rows[0].invite_code);

    const gameId = await createLeagueGame("owner-1", leagueId, {
      name: "Custom Points",
      url: "https://example.com/game",
      description: "Integration custom game",
      scoringKind: "points_max",
      weight: 1,
      curveExponent: 1,
      minRaw: 0,
      maxRaw: 100,
    });

    const edited = await updateLeagueGame("owner-1", leagueId, gameId, {
      name: "Custom Points",
      url: "https://example.com/game-v2",
      description: "Updated description",
      scoringKind: "points_max",
      weight: 2,
      curveExponent: 1,
      minRaw: 0,
      maxRaw: 200,
    });
    expect(edited.newVersion).toBe(true);

    const managed = await listManagedLeagueGames("owner-1", leagueId);
    const custom = managed.find((game) => game.gameId === gameId);
    expect(custom).toMatchObject({
      name: "Custom Points",
      url: "https://example.com/game-v2",
      active: true,
    });
    expect(Number(custom?.weight)).toBe(2);

    const memberGames = await listLeagueGames("member-1", leagueId);
    expect(memberGames.some((game) => game.gameId === gameId)).toBe(true);

    const today = leagueGameDate();
    await submitResult({
      userId: "member-1",
      leagueId,
      gameId,
      gameDate: today,
      rawScore: 100,
    });

    const board = await leagueLeaderboard("member-1", leagueId);
    expect(board.rows.some((row) => row.displayName === "Member")).toBe(true);
    expect(
      board.rows.find((row) => row.displayName === "Member")?.score,
    ).toBeGreaterThan(0);

    // Catalog games still present for manage page
    expect(managed.filter((game) => game.isCatalog).length).toBeGreaterThanOrEqual(4);
  });
});
