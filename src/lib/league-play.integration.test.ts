import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { Pool } from "pg";
import { assertSignupAllowed, SignupError } from "@/lib/auth/invite";
import { leagueLeaderboard } from "@/lib/leaderboard/service";
import {
  createLeagueForOwner,
  ensureBootstrapLeague,
  joinLeagueByInvite,
  listLeagueGames,
  listMembers,
  setMemberRole,
} from "@/lib/leagues/service";
import { leagueGameDate } from "@/lib/results/game-date";
import {
  listMySubmissions,
  listPendingCorrections,
  requestCorrection,
  reviewCorrection,
  submitResult,
} from "@/lib/results/service";

const databaseUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://daily_league:local-dev-only@127.0.0.1:5432/daily_league_test";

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

async function resetPlayData() {
  await pool.query("DELETE FROM signup_invites");
  await pool.query("DELETE FROM result_score_history");
  await pool.query("DELETE FROM score_corrections");
  await pool.query("DELETE FROM game_results");
  await pool.query("DELETE FROM league_games");
  // League-owned games cascade from leagues, but scoring_configs are ON DELETE RESTRICT.
  await pool.query(
    `DELETE FROM scoring_configs
     WHERE game_id IN (SELECT id FROM games WHERE league_id IS NOT NULL)`,
  );
  // Drop extra catalog versions from prior edit/rescore tests, then league-owned games.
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
  .then(() => true)
  .catch(() => false);

describe.skipIf(!hasDatabase)("league play workflows", () => {
  beforeEach(async () => {
    delete process.env.OWNER_EMAIL;
    await resetPlayData();
  });

  afterAll(async () => {
    await pool.end();
  });

  it("lets the first account bootstrap, then requires an invite", async () => {
    await expect(assertSignupAllowed("gray@example.test", null)).resolves.toEqual({
      bootstrap: true,
      leagueId: null,
    });

    await insertUser("owner-1", "gray@example.test", "Gray");
    const leagueId = await ensureBootstrapLeague("owner-1");
    expect(leagueId).toBeTruthy();

    await expect(assertSignupAllowed("friend@example.test", null)).rejects.toBeInstanceOf(
      SignupError,
    );

    const league = await pool.query<{ invite_code: string }>(
      "SELECT invite_code FROM leagues WHERE id = $1",
      [leagueId],
    );
    await expect(
      assertSignupAllowed("friend@example.test", league.rows[0].invite_code),
    ).resolves.toMatchObject({ bootstrap: false, leagueId });
  });

  it("locks bootstrap to OWNER_EMAIL when that variable is set", async () => {
    process.env.OWNER_EMAIL = "gray@example.test";
    await expect(
      assertSignupAllowed("someone@example.test", null),
    ).rejects.toThrow(/owner email/i);
    await expect(assertSignupAllowed("gray@example.test", null)).resolves.toMatchObject({
      bootstrap: true,
    });
  });

  it("creates a league, joins by invite, and lets the owner promote an admin", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    await insertUser("friend-1", "friend@example.test", "Friend");
    const leagueId = await createLeagueForOwner("owner-1", "Friday League");
    const games = await listLeagueGames("owner-1", leagueId);
    expect(games).toHaveLength(4);
    expect(games.every((game) => game.active)).toBe(true);

    const invite = await pool.query<{ invite_code: string }>(
      "SELECT invite_code FROM leagues WHERE id = $1",
      [leagueId],
    );
    await joinLeagueByInvite("friend-1", invite.rows[0].invite_code);
    await setMemberRole("owner-1", leagueId, "friend-1", "admin");

    const members = await listMembers("owner-1", leagueId);
    expect(members.map((member) => member.role).sort()).toEqual(["admin", "owner"]);
  });

  it("rejects a second league with the same name for the same player", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    await createLeagueForOwner("owner-1", "Daily Gamers");
    await expect(createLeagueForOwner("owner-1", "daily gamers")).rejects.toThrow(
      /already belong to a league with that name/i,
    );
  });

  it("submits a normalized score, rejects a duplicate, and applies an approved correction", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    const leagueId = await createLeagueForOwner("owner-1", "Score League");
    const games = await listLeagueGames("owner-1", leagueId);
    const krillion = games.find((game) => game.slug === "krillion");
    expect(krillion).toBeTruthy();
    const today = leagueGameDate();

    await submitResult({
      userId: "owner-1",
      leagueId,
      gameId: krillion!.gameId,
      gameDate: today,
      rawScore: 440,
    });

    const submissions = await listMySubmissions("owner-1", leagueId);
    expect(submissions).toHaveLength(1);
    expect(Number(submissions[0].normalizedScore)).toBe(62.86);
    expect(submissions[0].formulaVersion).toBe(1);

    await expect(
      submitResult({
        userId: "owner-1",
        leagueId,
        gameId: krillion!.gameId,
        gameDate: today,
        rawScore: 500,
      }),
    ).rejects.toThrow(/already submitted/i);

    await requestCorrection({
      userId: "owner-1",
      leagueId,
      resultId: submissions[0].id,
      rawScore: 700,
    });
    const pending = await listPendingCorrections("owner-1", leagueId);
    expect(pending).toHaveLength(1);

    await reviewCorrection({
      userId: "owner-1",
      leagueId,
      correctionId: pending[0].id,
      approve: true,
    });

    const updated = await listMySubmissions("owner-1", leagueId);
    expect(updated).toHaveLength(1);
    expect(Number(updated[0].rawScore)).toBe(700);
    expect(Number(updated[0].normalizedScore)).toBe(100);

    const history = await pool.query<{ status: string }>(
      `SELECT status FROM game_results
       WHERE league_id = $1
       ORDER BY submitted_at`,
      [leagueId],
    );
    expect(history.rows.map((row) => row.status)).toEqual(["superseded", "active"]);
  });

  it("ranks eligible players by weighted average and shows participation separately", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    await insertUser("friend-1", "friend@example.test", "Friend");
    const leagueId = await createLeagueForOwner("owner-1", "Board League");
    const invite = await pool.query<{ invite_code: string }>(
      "SELECT invite_code FROM leagues WHERE id = $1",
      [leagueId],
    );
    await joinLeagueByInvite("friend-1", invite.rows[0].invite_code);

    const games = await listLeagueGames("owner-1", leagueId);
    const today = leagueGameDate();
    const scores: Record<string, number> = {
      krillion: 700,
      noillirk: 2500,
      fermi: 1,
      maptap: 1000,
    };

    for (const game of games) {
      await submitResult({
        userId: "owner-1",
        leagueId,
        gameId: game.gameId,
        gameDate: today,
        rawScore: scores[game.slug],
      });
    }

    const krillion = games.find((game) => game.slug === "krillion")!;
    await submitResult({
      userId: "friend-1",
      leagueId,
      gameId: krillion.gameId,
      gameDate: today,
      rawScore: 350,
    });

    const board = await leagueLeaderboard("owner-1", leagueId);
    expect(board.rows[0].displayName).toBe("Owner");
    expect(board.rows[0].eligible).toBe(true);
    expect(board.rows[0].score).toBe(100);
    expect(board.rows[0].participation).toBe(1);
    expect(board.games.every((game) => game.weight === 1)).toBe(true);

    const friend = board.rows.find((row) => row.displayName === "Friend");
    expect(friend?.eligible).toBe(false);
    expect(friend?.score).toBe(50);
    expect(friend?.participation).toBe(0.25);
  });
});
