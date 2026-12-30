# Roadmap

## Phase 1 — Foundation

Done:

- Next.js app scaffold with the module layout
- Scoring research and confirmed 0–100 formulas
- Scoring engine and unit tests
- Postgres schema, migration, and membership authorization
- Render Blueprint for the web service and database
- Architecture, database, scoring, and open-question docs

## Phase 2 — Accounts, leagues, scores, and a basic leaderboard

Done in this milestone:

- Invite-only sign-up, sign-in, and sign-out with Better Auth
- First-owner bootstrap and league invite codes
- Create a league, join with an invite, members list, owner and admin roles
- League game list with the four games enabled
- Daily result submission, normalized score, formula version, and duplicate prevention
- My submissions and owner/admin correction approval
- League leaderboard: weighted average of normalized scores, participation shown separately, 50% eligibility

## Later

- Email verification and password reset, once Resend is wired
- History and charts
- Per-league weights and a configurable participation minimum
- Additional games added by scoring config
