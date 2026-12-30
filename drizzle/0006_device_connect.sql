-- Short-lived one-time codes for handing personal API tokens to the iPhone app
-- (and similar device clients) without putting the long-lived secret in a URL.
--> statement-breakpoint

CREATE TABLE device_connect_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_hash text NOT NULL UNIQUE,
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  client text NOT NULL,
  token_name text NOT NULL,
  scopes text[] NOT NULL DEFAULT ARRAY['ingest', 'read']::text[],
  redirect_uri text,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT device_connect_codes_client_nonempty CHECK (length(trim(client)) > 0),
  CONSTRAINT device_connect_codes_name_nonempty CHECK (length(trim(token_name)) > 0),
  CONSTRAINT device_connect_codes_scopes_nonempty CHECK (cardinality(scopes) > 0)
);
--> statement-breakpoint

CREATE INDEX device_connect_codes_user_id_idx ON device_connect_codes (user_id);
--> statement-breakpoint

CREATE INDEX device_connect_codes_active_hash_idx
  ON device_connect_codes (code_hash)
  WHERE consumed_at IS NULL;
--> statement-breakpoint

GRANT SELECT, INSERT, UPDATE, DELETE ON device_connect_codes TO daily_league_app;
--> statement-breakpoint

ALTER TABLE device_connect_codes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

CREATE POLICY device_connect_codes_select ON device_connect_codes
  FOR SELECT TO daily_league_app
  USING (user_id = app.current_user_id());
--> statement-breakpoint

CREATE POLICY device_connect_codes_insert ON device_connect_codes
  FOR INSERT TO daily_league_app
  WITH CHECK (user_id = app.current_user_id());
--> statement-breakpoint

CREATE POLICY device_connect_codes_update ON device_connect_codes
  FOR UPDATE TO daily_league_app
  USING (user_id = app.current_user_id())
  WITH CHECK (user_id = app.current_user_id());
--> statement-breakpoint

CREATE POLICY device_connect_codes_delete ON device_connect_codes
  FOR DELETE TO daily_league_app
  USING (user_id = app.current_user_id());
