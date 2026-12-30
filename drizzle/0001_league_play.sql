-- League play: correction requests, and a place for the Resend hook later.
-- Game dates stay a calendar date. The app writes that date in America/Chicago.

CREATE TABLE score_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  result_id uuid NOT NULL REFERENCES game_results(id) ON DELETE CASCADE,
  league_id uuid NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  requested_by text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  proposed_raw numeric(12, 4) NOT NULL,
  proposed_normalized numeric(6, 2) NOT NULL,
  scoring_config_id uuid NOT NULL REFERENCES scoring_configs(id) ON DELETE RESTRICT,
  formula_version integer NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  reviewed_by text REFERENCES "user"(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT score_corrections_status_check
    CHECK (status IN ('pending', 'approved', 'rejected')),
  CONSTRAINT score_corrections_normalized_check
    CHECK (proposed_normalized >= 0 AND proposed_normalized <= 100)
);
--> statement-breakpoint

CREATE UNIQUE INDEX score_corrections_one_pending_idx
  ON score_corrections (result_id)
  WHERE status = 'pending';
--> statement-breakpoint

CREATE INDEX score_corrections_league_status_idx
  ON score_corrections (league_id, status);
--> statement-breakpoint

CREATE TRIGGER score_corrections_set_updated_at
  BEFORE UPDATE ON score_corrections
  FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
--> statement-breakpoint

GRANT SELECT, INSERT, UPDATE ON score_corrections TO daily_league_app;
--> statement-breakpoint

ALTER TABLE score_corrections ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

CREATE POLICY score_corrections_select ON score_corrections
  FOR SELECT TO daily_league_app
  USING (app.is_league_member(league_id));
--> statement-breakpoint

CREATE POLICY score_corrections_insert ON score_corrections
  FOR INSERT TO daily_league_app
  WITH CHECK (
    requested_by = app.current_user_id()
    AND app.is_league_member(league_id)
  );
--> statement-breakpoint

CREATE POLICY score_corrections_update ON score_corrections
  FOR UPDATE TO daily_league_app
  USING (app.is_league_member(league_id))
  WITH CHECK (app.is_league_member(league_id));
--> statement-breakpoint

-- Holds the invite used at signup until the new account is joined to that league.
-- Written only by the owner connection during Better Auth hooks.
CREATE TABLE signup_invites (
  email text PRIMARY KEY,
  invite_code text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
