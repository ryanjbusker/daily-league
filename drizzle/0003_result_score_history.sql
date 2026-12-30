-- Audit trail when managers re-score past results under a new (or current) formula.
--> statement-breakpoint

CREATE TABLE result_score_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  result_id uuid NOT NULL REFERENCES game_results(id) ON DELETE CASCADE,
  league_id uuid NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  game_id uuid NOT NULL REFERENCES games(id) ON DELETE RESTRICT,
  raw_score numeric(12, 4) NOT NULL,
  previous_normalized_score numeric(6, 2) NOT NULL,
  previous_scoring_config_id uuid NOT NULL REFERENCES scoring_configs(id) ON DELETE RESTRICT,
  previous_formula_version integer NOT NULL,
  new_normalized_score numeric(6, 2) NOT NULL,
  new_scoring_config_id uuid NOT NULL REFERENCES scoring_configs(id) ON DELETE RESTRICT,
  new_formula_version integer NOT NULL,
  triggered_by text NOT NULL REFERENCES "user"(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT result_score_history_previous_normalized_check
    CHECK (previous_normalized_score >= 0 AND previous_normalized_score <= 100),
  CONSTRAINT result_score_history_new_normalized_check
    CHECK (new_normalized_score >= 0 AND new_normalized_score <= 100)
);
--> statement-breakpoint

CREATE INDEX result_score_history_result_id_idx
  ON result_score_history (result_id, created_at DESC);
--> statement-breakpoint

CREATE INDEX result_score_history_league_game_idx
  ON result_score_history (league_id, game_id, created_at DESC);
--> statement-breakpoint

GRANT SELECT, INSERT ON result_score_history TO daily_league_app;
--> statement-breakpoint

ALTER TABLE result_score_history ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint

CREATE POLICY result_score_history_select ON result_score_history
  FOR SELECT TO daily_league_app
  USING (app.is_league_member(league_id));
--> statement-breakpoint

CREATE POLICY result_score_history_insert ON result_score_history
  FOR INSERT TO daily_league_app
  WITH CHECK (
    triggered_by = app.current_user_id()
    AND app.is_league_manager(league_id)
  );
