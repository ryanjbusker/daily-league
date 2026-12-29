# Roadmap

## Phase 1 — Foundation

Done in this phase:

- Next.js app scaffold with the module layout
- Scoring research and proposed 0–100 formulas
- Scoring engine and unit tests
- Postgres schema, migration, and membership authorization
- Render Blueprint for the web service and database
- Architecture, database, scoring, and open-question docs

Not in this phase: sign-in screens, league creation, result submission, or live leaderboards.

## Phase 2 — Accounts and leagues

- Sign-up, sign-in, and sign-out with Better Auth
- Profile creation
- Create a league, invite members, and join
- League pages that use the membership-scoped data access layer
- Email delivery, once a provider is chosen

## Phase 3 — Results

- Submit a daily raw score for a league game
- Normalize with the scoring config in effect
- Store raw and normalized scores separately
- Reject a second active result for the same user, league, game, and date
- Correction flow that supersedes the previous row

## Phase 4 — Leaderboard and statistics

- League leaderboard from weighted normalized scores
- Equal game weights at the start
- Missing submissions omitted, not scored as zero
- Participation shown separately from score
- History and charts

## Phase 5 — League controls

- Per-league game list and weights
- Minimum participation, if Gray wants one
- Result review for disputed scores
- Additional games added by scoring config
