import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { Pool } from "pg";
import {
  createLeagueGame,
  setLeagueGameWeight,
  updateLeagueGame,
} from "@/lib/games/manage";
import {
  previewRescoreCurrentConfig,
  rescoreWithCurrentConfig,
} from "@/lib/games/rescore";
import { leagueLeaderboard } from "@/lib/leaderboard/service";
import {
  createLeagueForOwner,
  joinLeagueByInvite,
  LeagueError,
} from "@/lib/leagues/service";
import { leagueGameDate } from "@/lib/results/game-date";
import { listMySubmissions, submitResult } from "@/lib/results/service";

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
  .then(() => true)
  .catch(() => false);

describe.skipIf(!hasDatabase)("live weights and re-score", () => {
  beforeEach(async () => {
    await reset();
  });

  afterAll(async () => {
    await pool.end();
  });

  it("changes overall score immediately when weight changes, without touching normalized scores", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    const leagueId = await createLeagueForOwner("owner-1", "Weight League");
    const gameId = await createLeagueGame("owner-1", leagueId, {
      name: "Weight Game",
      url: "",
      description: "",
      scoringKind: "points_max",
      weight: 1,
      curveExponent: 1,
      minRaw: 0,
      maxRaw: 100,
    });
    const other = await createLeagueGame("owner-1", leagueId, {
      name: "Other Game",
      url: "",
      description: "",
      scoringKind: "points_max",
      weight: 1,
      curveExponent: 1,
      minRaw: 0,
      maxRaw: 100,
    });

    await submitResult({
      userId: "owner-1",
      leagueId,
      gameId,
      gameDate: leagueGameDate(),
      rawScore: 50,
    });
    await submitResult({
      userId: "owner-1",
      leagueId,
      gameId: other,
      gameDate: leagueGameDate(),
      rawScore: 100,
    });

    const even = await leagueLeaderboard("owner-1", leagueId);
    expect(even.rows[0].score).toBe(75);

    await setLeagueGameWeight("owner-1", leagueId, gameId, 3);
    const weighted = await leagueLeaderboard("owner-1", leagueId);
    // (50*3 + 100*1) / 4 = 62.5 — live weight at read time
    expect(weighted.rows[0].score).toBe(62.5);
    expect(weighted.games.find((game) => game.gameId === gameId)?.weight).toBe(3);

    const afterNorm = await listMySubmissions("owner-1", leagueId);
    expect(
      afterNorm.some((row) => Number(row.normalizedScore) === 50),
    ).toBe(true);
    expect(
      afterNorm.some((row) => Number(row.normalizedScore) === 100),
    ).toBe(true);
  });

  it("re-scores past results when scoring changes with rescore_all and writes history", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    await insertUser("member-1", "member@example.test", "Member");
    const leagueId = await createLeagueForOwner("owner-1", "Rescore League");
    const invite = await pool.query<{ invite_code: string }>(
      "SELECT invite_code FROM leagues WHERE id = $1",
      [leagueId],
    );
    await joinLeagueByInvite("member-1", invite.rows[0].invite_code);

    const gameId = await createLeagueGame("owner-1", leagueId, {
      name: "Curve Game",
      url: "",
      description: "",
      scoringKind: "points_max",
      weight: 1,
      curveExponent: 1,
      minRaw: 0,
      maxRaw: 100,
    });

    await submitResult({
      userId: "member-1",
      leagueId,
      gameId,
      gameDate: leagueGameDate(),
      rawScore: 50,
    });

    const before = await listMySubmissions("member-1", leagueId);
    expect(Number(before[0].normalizedScore)).toBe(50);
    expect(before[0].formulaVersion).toBe(1);

    const updated = await updateLeagueGame(
      "owner-1",
      leagueId,
      gameId,
      {
        name: "Curve Game",
        url: "",
        description: "",
        scoringKind: "points_max",
        weight: 1,
        curveExponent: 2,
        minRaw: 0,
        maxRaw: 100,
      },
      { applyMode: "rescore_all" },
    );
    expect(updated.newVersion).toBe(true);
    expect(updated.rescored).toBe(1);

    const after = await listMySubmissions("member-1", leagueId);
    expect(Number(after[0].normalizedScore)).toBe(25);
    expect(after[0].formulaVersion).toBe(2);
    expect(Number(after[0].rawScore)).toBe(50);

    const history = await pool.query<{
      previous_normalized_score: string;
      new_normalized_score: string;
      previous_formula_version: number;
      new_formula_version: number;
      triggered_by: string;
    }>("SELECT * FROM result_score_history WHERE league_id = $1", [leagueId]);
    expect(history.rows).toHaveLength(1);
    expect(Number(history.rows[0].previous_normalized_score)).toBe(50);
    expect(Number(history.rows[0].new_normalized_score)).toBe(25);
    expect(history.rows[0].previous_formula_version).toBe(1);
    expect(history.rows[0].new_formula_version).toBe(2);
    expect(history.rows[0].triggered_by).toBe("owner-1");
  });

  it("keeps past normalized scores when applyMode is new_only, then re-scores on demand", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    const leagueId = await createLeagueForOwner("owner-1", "Later Rescore");
    const gameId = await createLeagueGame("owner-1", leagueId, {
      name: "Later Game",
      url: "",
      description: "",
      scoringKind: "points_max",
      weight: 1,
      curveExponent: 1,
      minRaw: 0,
      maxRaw: 100,
    });
    await submitResult({
      userId: "owner-1",
      leagueId,
      gameId,
      gameDate: leagueGameDate(),
      rawScore: 50,
    });

    await updateLeagueGame(
      "owner-1",
      leagueId,
      gameId,
      {
        name: "Later Game",
        url: "",
        description: "",
        scoringKind: "points_max",
        weight: 1,
        curveExponent: 2,
        minRaw: 0,
        maxRaw: 100,
      },
      { applyMode: "new_only" },
    );

    const kept = await listMySubmissions("owner-1", leagueId);
    expect(Number(kept[0].normalizedScore)).toBe(50);
    expect(kept[0].formulaVersion).toBe(1);

    const preview = await previewRescoreCurrentConfig("owner-1", leagueId, gameId);
    expect(preview.resultCount).toBe(1);
    expect(preview.samples[0].previousNormalized).toBe(50);
    expect(preview.samples[0].newNormalized).toBe(25);

    const result = await rescoreWithCurrentConfig("owner-1", leagueId, gameId);
    expect(result.updated).toBe(1);

    const after = await listMySubmissions("owner-1", leagueId);
    expect(Number(after[0].normalizedScore)).toBe(25);
    expect(after[0].formulaVersion).toBe(2);
  });

  it("rejects re-score from a non-manager", async () => {
    await insertUser("owner-1", "owner@example.test", "Owner");
    await insertUser("member-1", "member@example.test", "Member");
    const leagueId = await createLeagueForOwner("owner-1", "Perms League");
    const invite = await pool.query<{ invite_code: string }>(
      "SELECT invite_code FROM leagues WHERE id = $1",
      [leagueId],
    );
    await joinLeagueByInvite("member-1", invite.rows[0].invite_code);
    const gameId = await createLeagueGame("owner-1", leagueId, {
      name: "Perm Game",
      url: "",
      description: "",
      scoringKind: "points_max",
      weight: 1,
      curveExponent: 1,
      minRaw: 0,
      maxRaw: 100,
    });

    await expect(
      rescoreWithCurrentConfig("member-1", leagueId, gameId),
    ).rejects.toBeInstanceOf(LeagueError);
  });
});
