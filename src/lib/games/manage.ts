import "server-only";

import {
  gameFormSchema,
  gameFormToParserConfig,
  gameFormToScoringConfig,
  gameFormToSitePatterns,
  slugifyGameName,
  type GameFormValues,
} from "@/lib/games/game-form-schema";
import type { ParserConfig } from "@/lib/ingest/types";
import { rescoreResultsInTransaction } from "@/lib/games/rescore";
import {
  configsEqual,
  type ScoringApplyMode,
} from "@/lib/games/scoring-changed";
import { scoringKindFromConfig } from "@/lib/games/scoring-kind";
import { getPool } from "@/lib/db/client";
import {
  canManageLeague,
  LeagueError,
  requireMembership,
} from "@/lib/leagues/service";
import { scoringConfigFromRow } from "@/lib/scoring/from-row";
import { formatSecondsAsTime } from "@/lib/scoring/time";
import type {
  InputKind,
  ScoringConfig,
  ScoringKind,
  ScoringParams,
} from "@/lib/scoring/types";

export interface ManagedLeagueGame {
  gameId: string;
  slug: string;
  name: string;
  description: string;
  url: string | null;
  inputKind: InputKind;
  isCatalog: boolean;
  active: boolean;
  weight: string;
  formulaVersion: number;
  formulaType: string;
  scoringKind: ScoringKind;
}

export interface ScoringVersionRow {
  id: string;
  version: number;
  formulaType: string;
  direction: string;
  minRaw: string;
  maxRaw: string;
  params: ScoringParams;
  effectiveFrom: string;
}

export interface GameEditorModel {
  gameId: string;
  leagueId: string;
  isCatalog: boolean;
  name: string;
  description: string;
  url: string | null;
  inputKind: InputKind;
  weight: string;
  active: boolean;
  currentConfig: ScoringConfig;
  formDefaults: GameFormValues;
  versions: ScoringVersionRow[];
}

function requireManager(role: string): void {
  if (!canManageLeague(role as "owner" | "admin" | "member")) {
    throw new LeagueError("Only an owner or admin can manage games");
  }
}

async function latestConfigRow(gameId: string) {
  const result = await getPool().query<{
    id: string;
    version: number;
    formula_type: string;
    direction: string;
    min_raw: string;
    max_raw: string;
    params: ScoringParams | null;
  }>(
    `SELECT id, version, formula_type, direction, min_raw::text, max_raw::text, params
     FROM scoring_configs
     WHERE game_id = $1
     ORDER BY version DESC
     LIMIT 1`,
    [gameId],
  );
  const row = result.rows[0];
  if (!row) throw new LeagueError("That game has no scoring config");
  return row;
}

function formDefaultsFromConfig(
  config: ScoringConfig,
  meta: {
    name: string;
    description: string;
    url: string | null;
    weight: string;
    parserConfig?: ParserConfig;
    sitePatterns?: string[];
  },
): GameFormValues {
  const scoringKind = scoringKindFromConfig(config);
  const parser = meta.parserConfig ?? {};
  const defaults: GameFormValues = {
    name: meta.name,
    description: meta.description,
    url: meta.url ?? "",
    scoringKind,
    weight: Number(meta.weight),
    curveExponent: config.params?.curveExponent ?? 1,
    minRaw: config.minRaw,
    maxRaw: config.maxRaw,
    perfect: config.params?.perfect ?? config.minRaw,
    worst: config.params?.worst ?? config.maxRaw,
    bestTime: formatSecondsAsTime(config.minRaw),
    worstTime: formatSecondsAsTime(config.maxRaw),
    parserMode:
      parser && "mode" in parser && parser.mode === "regex" ? "regex" : "none",
    parserPattern:
      parser && "mode" in parser && parser.mode === "regex"
        ? parser.pattern
        : "",
    parserHeader:
      parser && "mode" in parser && parser.mode === "regex"
        ? parser.header ?? ""
        : "",
    parserPuzzleEpoch:
      parser && "mode" in parser && parser.mode === "regex"
        ? parser.puzzleEpoch ?? ""
        : "",
    sitePatterns: (meta.sitePatterns ?? []).join("\n"),
  };
  return gameFormSchema.parse(defaults);
}

export async function listManagedLeagueGames(
  userId: string,
  leagueId: string,
): Promise<ManagedLeagueGame[]> {
  await requireMembership(userId, leagueId);
  const result = await getPool().query<{
    gameId: string;
    slug: string;
    name: string;
    description: string;
    url: string | null;
    inputKind: InputKind;
    leagueOwned: string | null;
    active: boolean;
    weight: string;
    version: number;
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
       games.league_id AS "leagueOwned",
       league_games.active,
       league_games.weight::text AS weight,
       scoring_configs.version,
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
      version: row.version,
      formula_type: row.formulaType,
      direction: row.direction,
      min_raw: row.minRaw,
      max_raw: row.maxRaw,
      params: row.params,
    });
    return {
      gameId: row.gameId,
      slug: row.slug,
      name: row.name,
      description: row.description,
      url: row.url,
      inputKind: row.inputKind,
      isCatalog: row.leagueOwned === null,
      active: row.active,
      weight: row.weight,
      formulaVersion: row.version,
      formulaType: row.formulaType,
      scoringKind: scoringKindFromConfig(config),
    };
  });
}

export async function getGameEditorModel(
  userId: string,
  leagueId: string,
  gameId: string,
): Promise<GameEditorModel> {
  const member = await requireMembership(userId, leagueId);
  requireManager(member.role);

  const game = await getPool().query<{
    gameId: string;
    name: string;
    description: string;
    url: string | null;
    inputKind: InputKind;
    leagueId: string | null;
    parserConfig: ParserConfig;
    sitePatterns: string[] | null;
    active: boolean;
    weight: string;
    pinnedConfigId: string | null;
  }>(
    `SELECT
       games.id AS "gameId",
       games.name,
       games.description,
       games.url,
       games.input_kind AS "inputKind",
       games.league_id AS "leagueId",
       COALESCE(games.parser_config, '{}'::jsonb) AS "parserConfig",
       games.site_patterns AS "sitePatterns",
       league_games.active,
       league_games.weight::text AS weight,
       league_games.scoring_config_id AS "pinnedConfigId"
     FROM league_games
     JOIN games ON games.id = league_games.game_id
     WHERE league_games.league_id = $1
       AND league_games.game_id = $2
       AND (games.league_id IS NULL OR games.league_id = $1)`,
    [leagueId, gameId],
  );
  const row = game.rows[0];
  if (!row) throw new LeagueError("Game not found in this league");

  const pinned = row.pinnedConfigId
    ? await getPool().query<{
        id: string;
        version: number;
        formula_type: string;
        direction: string;
        min_raw: string;
        max_raw: string;
        params: ScoringParams | null;
      }>(
        `SELECT id, version, formula_type, direction, min_raw::text, max_raw::text, params
         FROM scoring_configs WHERE id = $1`,
        [row.pinnedConfigId],
      )
    : null;
  const currentRow = pinned?.rows[0] ?? (await latestConfigRow(gameId));
  const currentConfig = scoringConfigFromRow(currentRow);

  const versions = await getPool().query<ScoringVersionRow>(
    `SELECT
       id,
       version,
       formula_type AS "formulaType",
       direction,
       min_raw::text AS "minRaw",
       max_raw::text AS "maxRaw",
       params,
       effective_from::text AS "effectiveFrom"
     FROM scoring_configs
     WHERE game_id = $1
     ORDER BY version DESC`,
    [gameId],
  );

  return {
    gameId: row.gameId,
    leagueId,
    isCatalog: row.leagueId === null,
    name: row.name,
    description: row.description,
    url: row.url,
    inputKind: row.inputKind,
    weight: row.weight,
    active: row.active,
    currentConfig,
    formDefaults: formDefaultsFromConfig(currentConfig, {
      name: row.name,
      description: row.description,
      url: row.url,
      weight: row.weight,
      parserConfig: row.parserConfig,
      sitePatterns: row.sitePatterns ?? [],
    }),
    versions: versions.rows,
  };
}

async function uniqueLeagueSlug(leagueId: string, name: string): Promise<string> {
  const base = slugifyGameName(name);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const slug = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const existing = await getPool().query(
      `SELECT 1 FROM games WHERE league_id = $1 AND slug = $2`,
      [leagueId, slug],
    );
    if (existing.rowCount === 0) return slug;
  }
  return `${base}-${Date.now().toString(36)}`;
}

async function nextScoringVersion(
  client: import("pg").PoolClient,
  gameId: string,
): Promise<number> {
  const result = await client.query<{ version: number }>(
    `SELECT COALESCE(MAX(version), 0)::int AS version
     FROM scoring_configs
     WHERE game_id = $1`,
    [gameId],
  );
  return Number(result.rows[0]?.version ?? 0) + 1;
}

export async function createLeagueGame(
  userId: string,
  leagueId: string,
  rawValues: unknown,
): Promise<string> {
  const member = await requireMembership(userId, leagueId);
  requireManager(member.role);

  const values = gameFormSchema.parse(rawValues);
  const { config, inputKind } = gameFormToScoringConfig(values, 1);
  const parserConfig = gameFormToParserConfig(values);
  const sitePatterns = gameFormToSitePatterns(values);
  const slug = await uniqueLeagueSlug(leagueId, values.name);

  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const game = await client.query<{ id: string }>(
      `INSERT INTO games (league_id, slug, name, description, url, input_kind, parser_config, site_patterns, active)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::text[], true)
       RETURNING id`,
      [
        leagueId,
        slug,
        values.name,
        values.description,
        values.url,
        inputKind,
        JSON.stringify(parserConfig),
        sitePatterns,
      ],
    );
    const gameId = game.rows[0].id;
    const scoring = await client.query<{ id: string }>(
      `INSERT INTO scoring_configs (
         game_id, version, formula_type, direction, min_raw, max_raw, params
       ) VALUES ($1, 1, $2, $3, $4, $5, $6::jsonb)
       RETURNING id`,
      [
        gameId,
        config.formulaType,
        config.direction,
        config.minRaw,
        config.maxRaw,
        JSON.stringify(config.params ?? {}),
      ],
    );
    await client.query(
      `INSERT INTO league_games (league_id, game_id, scoring_config_id, weight, active)
       VALUES ($1, $2, $3, $4, true)`,
      [leagueId, gameId, scoring.rows[0].id, values.weight],
    );
    await client.query("COMMIT");
    return gameId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateLeagueGame(
  userId: string,
  leagueId: string,
  gameId: string,
  rawValues: unknown,
  options: { applyMode?: ScoringApplyMode } = {},
): Promise<{ newVersion: boolean; rescored: number }> {
  const member = await requireMembership(userId, leagueId);
  requireManager(member.role);

  const applyMode: ScoringApplyMode = options.applyMode ?? "rescore_all";
  const values = gameFormSchema.parse(rawValues);
  const editor = await getGameEditorModel(userId, leagueId, gameId);
  const { config: draftConfig, inputKind } = gameFormToScoringConfig(values, 1);
  const comparableNext: ScoringConfig = {
    ...draftConfig,
    formulaVersion: editor.currentConfig.formulaVersion,
  };
  const scoringChanged = !configsEqual(comparableNext, editor.currentConfig);

  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    if (!editor.isCatalog) {
      const parserConfig = gameFormToParserConfig(values);
      const sitePatterns = gameFormToSitePatterns(values);
      await client.query(
        `UPDATE games
         SET name = $3,
             description = $4,
             url = $5,
             input_kind = $6,
             parser_config = $7::jsonb,
             site_patterns = $8::text[],
             updated_at = now()
         WHERE id = $1 AND league_id = $2`,
        [
          gameId,
          leagueId,
          values.name,
          values.description,
          values.url,
          inputKind,
          JSON.stringify(parserConfig),
          sitePatterns,
        ],
      );
    }

    // Weight is live at read time on the leaderboard; storing it only on league_games.
    await client.query(
      `UPDATE league_games
       SET weight = $3, updated_at = now()
       WHERE league_id = $1 AND game_id = $2`,
      [leagueId, gameId, values.weight],
    );

    let rescored = 0;
    let newVersion = false;
    let pinnedConfigId: string | null = null;
    let pinnedConfig: ScoringConfig | null = null;

    if (scoringChanged) {
      const nextVersion = await nextScoringVersion(client, gameId);
      const { config } = gameFormToScoringConfig(values, nextVersion);
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO scoring_configs (
           game_id, version, formula_type, direction, min_raw, max_raw, params
         ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
         RETURNING id`,
        [
          gameId,
          nextVersion,
          config.formulaType,
          config.direction,
          config.minRaw,
          config.maxRaw,
          JSON.stringify(config.params ?? {}),
        ],
      );
      pinnedConfigId = inserted.rows[0].id;
      pinnedConfig = config;
      newVersion = true;
      await client.query(
        `UPDATE league_games
         SET scoring_config_id = $3, updated_at = now()
         WHERE league_id = $1 AND game_id = $2`,
        [leagueId, gameId, pinnedConfigId],
      );

      if (applyMode === "rescore_all") {
        const result = await rescoreResultsInTransaction(client, {
          userId,
          leagueId,
          gameId,
          config: pinnedConfig,
          scoringConfigId: pinnedConfigId,
        });
        rescored = result.updated;
      }
    }

    await client.query("COMMIT");
    return { newVersion, rescored };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function setLeagueGameWeight(
  userId: string,
  leagueId: string,
  gameId: string,
  weight: number,
): Promise<void> {
  const member = await requireMembership(userId, leagueId);
  requireManager(member.role);
  if (!Number.isFinite(weight) || weight <= 0) {
    throw new LeagueError("Weight must be a positive number");
  }
  const result = await getPool().query(
    `UPDATE league_games
     SET weight = $3, updated_at = now()
     WHERE league_id = $1 AND game_id = $2`,
    [leagueId, gameId, weight],
  );
  if (result.rowCount === 0) {
    throw new LeagueError("Game not found in this league");
  }
}
