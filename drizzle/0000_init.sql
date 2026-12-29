-- Daily League initial schema for Render Postgres.
-- Better Auth owns user, session, account, and verification.
-- League data is authorized in the server data-access layer and again by RLS.

CREATE SCHEMA IF NOT EXISTS app;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
--> statement-breakpoint

CREATE TABLE "user" (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  email_verified boolean NOT NULL,
  image text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);
--> statement-breakpoint

CREATE TABLE session (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);
--> statement-breakpoint

CREATE INDEX session_user_id_idx ON session (user_id);
--> statement-breakpoint

CREATE TABLE account (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  account_id text NOT NULL,
  provider_id text NOT NULL,
  access_token text,
  refresh_token text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  scope text,
  id_token text,
  password text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);
--> statement-breakpoint

CREATE INDEX account_user_id_idx ON account (user_id);
--> statement-breakpoint

CREATE TABLE verification (
  id text PRIMARY KEY,
  identifier text NOT NULL,
  value text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz,
  updated_at timestamptz
);
--> statement-breakpoint

CREATE INDEX verification_identifier_idx ON verification (identifier);
--> statement-breakpoint

CREATE TABLE profiles (
  user_id text PRIMARY KEY REFERENCES "user"(id) ON DELETE CASCADE,
  username text NOT NULL UNIQUE,
  display_name text NOT NULL,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE TABLE games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE TABLE scoring_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id uuid NOT NULL REFERENCES games(id) ON DELETE RESTRICT,
  version integer NOT NULL,
  formula_type text NOT NULL,
  direction text NOT NULL,
  min_raw numeric(12, 4) NOT NULL,
  max_raw numeric(12, 4) NOT NULL,
  params jsonb NOT NULL DEFAULT '{}'::jsonb,
  effective_from timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT scoring_configs_formula_type_check
    CHECK (formula_type IN ('linear', 'closeness', 'log_multiplier', 'piecewise', 'placeholder')),
  CONSTRAINT scoring_configs_direction_check
    CHECK (direction IN ('higher_is_better', 'lower_is_better')),
  CONSTRAINT scoring_configs_range_check CHECK (max_raw >= min_raw),
  CONSTRAINT scoring_configs_game_version_key UNIQUE (game_id, version)
);
--> statement-breakpoint

CREATE TABLE leagues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  owner_user_id text NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
  invite_code text NOT NULL UNIQUE,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint

CREATE TABLE league_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  role text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  joined_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT league_members_role_check CHECK (role IN ('owner', 'admin', 'member')),
  CONSTRAINT league_members_status_check CHECK (status IN ('active', 'invited', 'left')),
  CONSTRAINT league_members_league_user_key UNIQUE (league_id, user_id)
);
--> statement-breakpoint

CREATE INDEX league_members_user_id_idx ON league_members (user_id);
--> statement-breakpoint

CREATE TABLE league_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  game_id uuid NOT NULL REFERENCES games(id) ON DELETE RESTRICT,
  scoring_config_id uuid REFERENCES scoring_configs(id) ON DELETE RESTRICT,
  weight numeric(8, 4) NOT NULL DEFAULT 1,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT league_games_weight_check CHECK (weight > 0),
  CONSTRAINT league_games_league_game_key UNIQUE (league_id, game_id)
);
--> statement-breakpoint

CREATE TABLE game_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  league_id uuid NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  game_id uuid NOT NULL REFERENCES games(id) ON DELETE RESTRICT,
  game_date date NOT NULL,
  raw_score numeric(12, 4) NOT NULL,
  normalized_score numeric(6, 2) NOT NULL,
  scoring_config_id uuid NOT NULL REFERENCES scoring_configs(id) ON DELETE RESTRICT,
  formula_version integer NOT NULL,
  raw_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'active',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT game_results_status_check CHECK (status IN ('active', 'superseded', 'void')),
  CONSTRAINT game_results_normalized_check CHECK (normalized_score >= 0 AND normalized_score <= 100),
  CONSTRAINT game_results_raw_finite_check CHECK (raw_score <> 'NaN'::numeric)
);
--> statement-breakpoint

CREATE INDEX game_results_league_date_idx ON game_results (league_id, game_date);
--> statement-breakpoint

CREATE INDEX game_results_user_id_idx ON game_results (user_id);
--> statement-breakpoint

CREATE UNIQUE INDEX game_results_one_active_idx
  ON game_results (user_id, league_id, game_id, game_date)
  WHERE status = 'active';
--> statement-breakpoint

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
--> statement-breakpoint

CREATE TRIGGER games_set_updated_at
  BEFORE UPDATE ON games
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
--> statement-breakpoint

CREATE TRIGGER leagues_set_updated_at
  BEFORE UPDATE ON leagues
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
--> statement-breakpoint

CREATE TRIGGER league_members_set_updated_at
  BEFORE UPDATE ON league_members
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
--> statement-breakpoint

CREATE TRIGGER league_games_set_updated_at
  BEFORE UPDATE ON league_games
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
--> statement-breakpoint

CREATE TRIGGER game_results_set_updated_at
  BEFORE UPDATE ON game_results
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
--> statement-breakpoint

INSERT INTO games (slug, name, description) VALUES
  ('krillion', 'Krillion', 'Daily rare-answer game. Higher displayed totals are better.'),
  ('noillirk', 'Noillirk', 'Daily common-answer game. Higher displayed point totals are better.'),
  ('fermi', 'Fermi', 'Daily estimation game. The displayed score is a lower-is-better multiplier.'),
  ('maptap', 'MapTap', 'Daily map game. Higher displayed Daily totals are better.');
--> statement-breakpoint

INSERT INTO scoring_configs (
  game_id, version, formula_type, direction, min_raw, max_raw, params
)
SELECT id, 1, 'linear', 'higher_is_better', 0, 700, '{}'::jsonb
FROM games WHERE slug = 'krillion';
--> statement-breakpoint

INSERT INTO scoring_configs (
  game_id, version, formula_type, direction, min_raw, max_raw, params
)
SELECT id, 1, 'linear', 'higher_is_better', 0, 2500, '{}'::jsonb
FROM games WHERE slug = 'noillirk';
--> statement-breakpoint

INSERT INTO scoring_configs (
  game_id, version, formula_type, direction, min_raw, max_raw, params
)
SELECT id, 1, 'log_multiplier', 'lower_is_better', 1, 1000, '{"perfect": 1, "worst": 1000}'::jsonb
FROM games WHERE slug = 'fermi';
--> statement-breakpoint

INSERT INTO scoring_configs (
  game_id, version, formula_type, direction, min_raw, max_raw, params
)
SELECT id, 1, 'linear', 'higher_is_better', 0, 1000, '{}'::jsonb
FROM games WHERE slug = 'maptap';
--> statement-breakpoint

-- The Render database user owns these tables and bypasses RLS.
-- League queries switch to this non-owner role so RLS applies.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'daily_league_app') THEN
    CREATE ROLE daily_league_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
  END IF;
END
$$;
--> statement-breakpoint

GRANT daily_league_app TO CURRENT_USER;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.current_user_id()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.current_user_id', true), '');
$$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.is_league_member(p_league_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM league_members
    WHERE league_id = p_league_id
      AND user_id = app.current_user_id()
      AND status = 'active'
  );
$$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.is_league_owner(p_league_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM leagues
    WHERE id = p_league_id
      AND owner_user_id = app.current_user_id()
  );
$$;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.shares_league(p_user_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM league_members AS mine
    JOIN league_members AS theirs
      ON theirs.league_id = mine.league_id
    WHERE mine.user_id = app.current_user_id()
      AND mine.status = 'active'
      AND theirs.user_id = p_user_id
      AND theirs.status = 'active'
  );
$$;
--> statement-breakpoint

REVOKE ALL ON FUNCTION app.is_league_member(uuid) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.is_league_owner(uuid) FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON FUNCTION app.shares_league(text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.current_user_id() TO daily_league_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.is_league_member(uuid) TO daily_league_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.is_league_owner(uuid) TO daily_league_app;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.shares_league(text) TO daily_league_app;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO daily_league_app;
--> statement-breakpoint
GRANT USAGE ON SCHEMA app TO daily_league_app;
--> statement-breakpoint

GRANT SELECT, INSERT, UPDATE, DELETE ON
  profiles,
  leagues,
  league_members,
  league_games,
  game_results
TO daily_league_app;
--> statement-breakpoint

GRANT SELECT ON games, scoring_configs TO daily_league_app;
--> statement-breakpoint

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE leagues ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE league_members ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE league_games ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE game_results ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE games ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE scoring_configs ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

CREATE POLICY profiles_select ON profiles
  FOR SELECT TO daily_league_app
  USING (user_id = app.current_user_id() OR app.shares_league(user_id));
--> statement-breakpoint

CREATE POLICY profiles_insert ON profiles
  FOR INSERT TO daily_league_app
  WITH CHECK (user_id = app.current_user_id());
--> statement-breakpoint

CREATE POLICY profiles_update ON profiles
  FOR UPDATE TO daily_league_app
  USING (user_id = app.current_user_id())
  WITH CHECK (user_id = app.current_user_id());
--> statement-breakpoint

CREATE POLICY leagues_select ON leagues
  FOR SELECT TO daily_league_app
  USING (app.is_league_member(id) OR owner_user_id = app.current_user_id());
--> statement-breakpoint

CREATE POLICY leagues_insert ON leagues
  FOR INSERT TO daily_league_app
  WITH CHECK (owner_user_id = app.current_user_id());
--> statement-breakpoint

CREATE POLICY leagues_update ON leagues
  FOR UPDATE TO daily_league_app
  USING (owner_user_id = app.current_user_id())
  WITH CHECK (owner_user_id = app.current_user_id());
--> statement-breakpoint

CREATE POLICY league_members_select ON league_members
  FOR SELECT TO daily_league_app
  USING (app.is_league_member(league_id) OR user_id = app.current_user_id());
--> statement-breakpoint

CREATE POLICY league_members_insert ON league_members
  FOR INSERT TO daily_league_app
  WITH CHECK (app.is_league_owner(league_id));
--> statement-breakpoint

CREATE POLICY league_members_update ON league_members
  FOR UPDATE TO daily_league_app
  USING (app.is_league_owner(league_id) OR user_id = app.current_user_id())
  WITH CHECK (app.is_league_owner(league_id) OR user_id = app.current_user_id());
--> statement-breakpoint

CREATE POLICY league_games_select ON league_games
  FOR SELECT TO daily_league_app
  USING (app.is_league_member(league_id));
--> statement-breakpoint

CREATE POLICY league_games_write ON league_games
  FOR ALL TO daily_league_app
  USING (app.is_league_owner(league_id))
  WITH CHECK (app.is_league_owner(league_id));
--> statement-breakpoint

CREATE POLICY game_results_select ON game_results
  FOR SELECT TO daily_league_app
  USING (app.is_league_member(league_id));
--> statement-breakpoint

CREATE POLICY game_results_insert ON game_results
  FOR INSERT TO daily_league_app
  WITH CHECK (
    user_id = app.current_user_id()
    AND app.is_league_member(league_id)
  );
--> statement-breakpoint

CREATE POLICY game_results_update ON game_results
  FOR UPDATE TO daily_league_app
  USING (user_id = app.current_user_id() AND app.is_league_member(league_id))
  WITH CHECK (user_id = app.current_user_id() AND app.is_league_member(league_id));
--> statement-breakpoint

CREATE POLICY games_select ON games
  FOR SELECT TO daily_league_app
  USING (app.current_user_id() IS NOT NULL);
--> statement-breakpoint

CREATE POLICY scoring_configs_select ON scoring_configs
  FOR SELECT TO daily_league_app
  USING (app.current_user_id() IS NOT NULL);
