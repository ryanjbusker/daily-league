-- League-owned custom games, input kinds, URLs, admin game management, RLS.
--> statement-breakpoint

ALTER TABLE games
  ADD COLUMN league_id uuid REFERENCES leagues(id) ON DELETE CASCADE,
  ADD COLUMN url text,
  ADD COLUMN input_kind text NOT NULL DEFAULT 'number';
--> statement-breakpoint

ALTER TABLE games
  ADD CONSTRAINT games_input_kind_check
  CHECK (input_kind IN ('number', 'decimal', 'time', 'percent'));
--> statement-breakpoint

ALTER TABLE games DROP CONSTRAINT games_slug_key;
--> statement-breakpoint

CREATE UNIQUE INDEX games_catalog_slug_uidx
  ON games (slug)
  WHERE league_id IS NULL;
--> statement-breakpoint

CREATE UNIQUE INDEX games_league_slug_uidx
  ON games (league_id, slug)
  WHERE league_id IS NOT NULL;
--> statement-breakpoint

CREATE INDEX games_league_id_idx ON games (league_id)
  WHERE league_id IS NOT NULL;
--> statement-breakpoint

UPDATE games SET url = 'https://krillion.io/' WHERE slug = 'krillion' AND league_id IS NULL;
--> statement-breakpoint
UPDATE games SET url = 'https://noillirk.com/' WHERE slug = 'noillirk' AND league_id IS NULL;
--> statement-breakpoint
UPDATE games SET url = 'https://fermi.gg/' WHERE slug = 'fermi' AND league_id IS NULL;
--> statement-breakpoint
UPDATE games SET url = 'https://maptap.gg/' WHERE slug = 'maptap' AND league_id IS NULL;
--> statement-breakpoint
UPDATE games SET input_kind = 'decimal' WHERE slug = 'fermi' AND league_id IS NULL;
--> statement-breakpoint

CREATE OR REPLACE FUNCTION app.is_league_manager(p_league_id uuid)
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
      AND role IN ('owner', 'admin')
  );
$$;
--> statement-breakpoint

REVOKE ALL ON FUNCTION app.is_league_manager(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app.is_league_manager(uuid) TO daily_league_app;
--> statement-breakpoint

DROP POLICY IF EXISTS league_games_write ON league_games;
--> statement-breakpoint

CREATE POLICY league_games_write ON league_games
  FOR ALL TO daily_league_app
  USING (app.is_league_manager(league_id))
  WITH CHECK (app.is_league_manager(league_id));
--> statement-breakpoint

DROP POLICY IF EXISTS games_select ON games;
--> statement-breakpoint

CREATE POLICY games_select ON games
  FOR SELECT TO daily_league_app
  USING (
    league_id IS NULL
    OR app.is_league_member(league_id)
  );
--> statement-breakpoint

CREATE POLICY games_insert ON games
  FOR INSERT TO daily_league_app
  WITH CHECK (
    league_id IS NOT NULL
    AND app.is_league_manager(league_id)
  );
--> statement-breakpoint

CREATE POLICY games_update ON games
  FOR UPDATE TO daily_league_app
  USING (
    league_id IS NOT NULL
    AND app.is_league_manager(league_id)
  )
  WITH CHECK (
    league_id IS NOT NULL
    AND app.is_league_manager(league_id)
  );
--> statement-breakpoint

DROP POLICY IF EXISTS scoring_configs_select ON scoring_configs;
--> statement-breakpoint

CREATE POLICY scoring_configs_select ON scoring_configs
  FOR SELECT TO daily_league_app
  USING (
    EXISTS (
      SELECT 1
      FROM games
      WHERE games.id = scoring_configs.game_id
        AND (
          games.league_id IS NULL
          OR app.is_league_member(games.league_id)
        )
    )
  );
--> statement-breakpoint

CREATE POLICY scoring_configs_insert ON scoring_configs
  FOR INSERT TO daily_league_app
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM games
      WHERE games.id = scoring_configs.game_id
        AND (
          (
            games.league_id IS NOT NULL
            AND app.is_league_manager(games.league_id)
          )
          OR (
            games.league_id IS NULL
            AND EXISTS (
              SELECT 1
              FROM league_games
              WHERE league_games.game_id = games.id
                AND app.is_league_manager(league_games.league_id)
            )
          )
        )
    )
  );
--> statement-breakpoint

GRANT SELECT, INSERT, UPDATE ON games TO daily_league_app;
--> statement-breakpoint
GRANT SELECT, INSERT ON scoring_configs TO daily_league_app;
