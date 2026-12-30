import type { Pool } from "pg";

/** Columns/tables/functions the running app requires after the latest migration. */
export const REQUIRED_SCHEMA_CHECKS: { label: string; sql: string }[] = [
  {
    label: "games.url",
    sql: `SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'games' AND column_name = 'url'`,
  },
  {
    label: "games.league_id",
    sql: `SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'games' AND column_name = 'league_id'`,
  },
  {
    label: "games.input_kind",
    sql: `SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'games' AND column_name = 'input_kind'`,
  },
  {
    label: "score_corrections",
    sql: `SELECT 1 FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = 'score_corrections'`,
  },
  {
    label: "app.is_league_manager",
    sql: `SELECT 1 FROM pg_proc p
          JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'app' AND p.proname = 'is_league_manager'`,
  },
  {
    label: "result_score_history",
    sql: `SELECT 1 FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = 'result_score_history'`,
  },
  {
    label: "games.parser_config",
    sql: `SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'games' AND column_name = 'parser_config'`,
  },
  {
    label: "linked_identities",
    sql: `SELECT 1 FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = 'linked_identities'`,
  },
  {
    label: "ingest_messages",
    sql: `SELECT 1 FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = 'ingest_messages'`,
  },
  {
    label: "games.site_patterns",
    sql: `SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'games' AND column_name = 'site_patterns'`,
  },
  {
    label: "api_tokens",
    sql: `SELECT 1 FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = 'api_tokens'`,
  },
];

export async function checkExpectedSchema(pool: Pool): Promise<{
  ok: boolean;
  present: string[];
  missing: string[];
}> {
  const present: string[] = [];
  const missing: string[] = [];
  for (const check of REQUIRED_SCHEMA_CHECKS) {
    const result = await pool.query(check.sql);
    if ((result.rowCount ?? 0) > 0) {
      present.push(check.label);
    } else {
      missing.push(check.label);
    }
  }
  return { ok: missing.length === 0, present, missing };
}

export async function assertExpectedSchema(pool: Pool): Promise<string[]> {
  const { ok, present, missing } = await checkExpectedSchema(pool);
  if (!ok) {
    throw new Error(
      `Database schema is missing required objects: ${missing.join(", ")}. ` +
        `Migrations may have been skipped (check drizzle journal \`when\` ordering).`,
    );
  }
  return present;
}
