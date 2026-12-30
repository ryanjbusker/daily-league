-- Personal API tokens, game site match patterns, and one-tap capture support.
--> statement-breakpoint

ALTER TABLE games
  ADD COLUMN IF NOT EXISTS site_patterns text[] NOT NULL DEFAULT '{}'::text[];
--> statement-breakpoint

UPDATE games
SET site_patterns = ARRAY['https://krillion.io/*']
WHERE slug = 'krillion' AND league_id IS NULL AND cardinality(site_patterns) = 0;
--> statement-breakpoint

UPDATE games
SET site_patterns = ARRAY[
  'https://noillirk.com/*',
  'https://*.noillirk.com/*',
  'https://playdaily.org/noillirk*'
]
WHERE slug = 'noillirk' AND league_id IS NULL AND cardinality(site_patterns) = 0;
--> statement-breakpoint

UPDATE games
SET site_patterns = ARRAY['https://fermi.gg/*']
WHERE slug = 'fermi' AND league_id IS NULL AND cardinality(site_patterns) = 0;
--> statement-breakpoint

UPDATE games
SET site_patterns = ARRAY[
  'https://maptap.gg/*',
  'https://www.maptap.gg/*'
]
WHERE slug = 'maptap' AND league_id IS NULL AND cardinality(site_patterns) = 0;
--> statement-breakpoint

CREATE TABLE api_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  name text NOT NULL,
  token_prefix text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  scopes text[] NOT NULL DEFAULT ARRAY['ingest']::text[],
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT api_tokens_name_nonempty CHECK (length(trim(name)) > 0),
  CONSTRAINT api_tokens_prefix_nonempty CHECK (length(trim(token_prefix)) > 0),
  CONSTRAINT api_tokens_scopes_nonempty CHECK (cardinality(scopes) > 0)
);
--> statement-breakpoint

CREATE INDEX api_tokens_user_id_idx ON api_tokens (user_id);
--> statement-breakpoint

CREATE INDEX api_tokens_active_user_idx
  ON api_tokens (user_id)
  WHERE revoked_at IS NULL;
--> statement-breakpoint

CREATE TRIGGER api_tokens_set_updated_at
  BEFORE UPDATE ON api_tokens
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
--> statement-breakpoint

GRANT SELECT, INSERT, UPDATE, DELETE ON api_tokens TO daily_league_app;
--> statement-breakpoint

ALTER TABLE api_tokens ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

CREATE POLICY api_tokens_select ON api_tokens
  FOR SELECT TO daily_league_app
  USING (user_id = app.current_user_id());
--> statement-breakpoint

CREATE POLICY api_tokens_insert ON api_tokens
  FOR INSERT TO daily_league_app
  WITH CHECK (user_id = app.current_user_id());
--> statement-breakpoint

CREATE POLICY api_tokens_update ON api_tokens
  FOR UPDATE TO daily_league_app
  USING (user_id = app.current_user_id())
  WITH CHECK (user_id = app.current_user_id());
--> statement-breakpoint

CREATE POLICY api_tokens_delete ON api_tokens
  FOR DELETE TO daily_league_app
  USING (user_id = app.current_user_id());
