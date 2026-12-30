-- Multi-channel score ingest: parser configs, linked identities, audit log.
--> statement-breakpoint

ALTER TABLE games
  ADD COLUMN IF NOT EXISTS parser_config jsonb NOT NULL DEFAULT '{}'::jsonb;
--> statement-breakpoint

CREATE TABLE linked_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  kind text NOT NULL,
  value text NOT NULL,
  verified_at timestamptz,
  verified_by text REFERENCES "user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT linked_identities_kind_check
    CHECK (kind IN ('phone', 'email', 'teams', 'discord', 'groupme', 'telegram', 'whatsapp', 'other')),
  CONSTRAINT linked_identities_value_nonempty CHECK (length(trim(value)) > 0)
);
--> statement-breakpoint

CREATE UNIQUE INDEX linked_identities_kind_value_uidx
  ON linked_identities (kind, lower(value));
--> statement-breakpoint

CREATE INDEX linked_identities_user_id_idx ON linked_identities (user_id);
--> statement-breakpoint

CREATE TRIGGER linked_identities_set_updated_at
  BEFORE UPDATE ON linked_identities
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
--> statement-breakpoint

CREATE TABLE ingest_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text NOT NULL,
  sender_kind text,
  sender_value text,
  user_id text REFERENCES "user"(id) ON DELETE SET NULL,
  league_id uuid REFERENCES leagues(id) ON DELETE SET NULL,
  raw_text text,
  image_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  received_at timestamptz NOT NULL DEFAULT now(),
  external_id text,
  status text NOT NULL DEFAULT 'received',
  parse_outcome jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_result_ids uuid[] NOT NULL DEFAULT '{}',
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ingest_messages_status_check
    CHECK (status IN ('received', 'parsed', 'submitted', 'needs_review', 'error')),
  CONSTRAINT ingest_messages_channel_nonempty CHECK (length(trim(channel)) > 0)
);
--> statement-breakpoint

CREATE INDEX ingest_messages_league_received_idx
  ON ingest_messages (league_id, received_at DESC);
--> statement-breakpoint

CREATE INDEX ingest_messages_status_idx
  ON ingest_messages (status, received_at DESC);
--> statement-breakpoint

CREATE UNIQUE INDEX ingest_messages_channel_external_uidx
  ON ingest_messages (channel, external_id)
  WHERE external_id IS NOT NULL;
--> statement-breakpoint

CREATE TRIGGER ingest_messages_set_updated_at
  BEFORE UPDATE ON ingest_messages
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
--> statement-breakpoint

GRANT SELECT, INSERT, UPDATE, DELETE ON linked_identities TO daily_league_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON ingest_messages TO daily_league_app;
--> statement-breakpoint

ALTER TABLE linked_identities ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE ingest_messages ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

CREATE POLICY linked_identities_select ON linked_identities
  FOR SELECT TO daily_league_app
  USING (
    user_id = app.current_user_id()
    OR app.shares_league(user_id)
  );
--> statement-breakpoint

CREATE POLICY linked_identities_insert ON linked_identities
  FOR INSERT TO daily_league_app
  WITH CHECK (user_id = app.current_user_id());
--> statement-breakpoint

CREATE POLICY linked_identities_update ON linked_identities
  FOR UPDATE TO daily_league_app
  USING (
    user_id = app.current_user_id()
    OR EXISTS (
      SELECT 1 FROM league_members
      WHERE league_members.user_id = linked_identities.user_id
        AND app.is_league_manager(league_members.league_id)
    )
  )
  WITH CHECK (
    user_id = app.current_user_id()
    OR EXISTS (
      SELECT 1 FROM league_members
      WHERE league_members.user_id = linked_identities.user_id
        AND app.is_league_manager(league_members.league_id)
    )
  );
--> statement-breakpoint

CREATE POLICY linked_identities_delete ON linked_identities
  FOR DELETE TO daily_league_app
  USING (user_id = app.current_user_id());
--> statement-breakpoint

CREATE POLICY ingest_messages_select ON ingest_messages
  FOR SELECT TO daily_league_app
  USING (
    user_id = app.current_user_id()
    OR (league_id IS NOT NULL AND app.is_league_manager(league_id))
  );
--> statement-breakpoint

CREATE POLICY ingest_messages_insert ON ingest_messages
  FOR INSERT TO daily_league_app
  WITH CHECK (true);
--> statement-breakpoint

CREATE POLICY ingest_messages_update ON ingest_messages
  FOR UPDATE TO daily_league_app
  USING (
    league_id IS NOT NULL AND app.is_league_manager(league_id)
  )
  WITH CHECK (
    league_id IS NOT NULL AND app.is_league_manager(league_id)
  );
