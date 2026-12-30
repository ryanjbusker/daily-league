# Architecture

Daily League is a multi-user leaderboard for friends who play the same daily games. The app covers invite-only accounts, leagues, daily score submission, corrections, and a basic leaderboard.

## Hosting

Gray chose Render for the whole stack: a Render web service runs the Next.js app, and Render Postgres stores accounts and league data.

That choice replaces the earlier Supabase and Vercel plan. Render already holds the database and the app in one workspace, the web service can use the database's private connection string, and one Blueprint can describe both resources. Secrets stay in Render environment variables and are read only on the server.

`render.yaml` describes the web service and the database in Ohio. Daily League belongs in the Render workspace for `ryanjbusker@gmail.com`, named My Workspace. The Blueprint uses the base paid plans: web `0.5c-512mb` and Postgres `0.1c-256mb`. Until a custom domain exists, auth uses `BETTER_AUTH_URL`, or the Render URL from `RENDER_EXTERNAL_URL`.

The web service binds to `0.0.0.0` and listens on `PORT`. The filesystem is ephemeral, so uploads and local files are not durable storage. Free web services spin down after inactivity, and free Postgres databases expire, so the Blueprint uses those paid plans.

League game dates use Central Time, `America/Chicago`.

## Application

The app is Next.js App Router, React, TypeScript, and Tailwind, with shadcn/ui components. Charts will use Recharts when the statistics screens are built.

Code is grouped by job:

| Area | Path | Phase 1 state |
| --- | --- | --- |
| Auth | `src/lib/auth` | Better Auth, invite-only signup, and the first-owner bootstrap. |
| Database | `src/lib/db` | Drizzle schema, connection helper, and membership-scoped data access. |
| Leagues | `src/lib/leagues` | Create, join, members, roles, and enabled games. |
| Games | `src/lib/games` | Re-exports the scoring registry. |
| Scoring | `src/lib/scoring` | Independent scoring engine and per-game configs. |
| Results | `src/lib/results` | Daily submission, duplicate prevention, and corrections. |
| Leaderboard | `src/lib/leaderboard` | Weighted average of normalized scores. |
| Statistics | `src/lib/statistics` | Participation rate. Missing games are not zeros. |
| UI | `src/app`, `src/components` | Dark, mobile-friendly screens for auth, leagues, scores, and the leaderboard. |

## Auth

Auth is Better Auth, stored in the same Postgres database.

Better Auth is the better fit for a new self-hosted app on plain Postgres. Email and password sign-up, password hashing, sessions, verification records, and rate limiting are built in. Auth.js can do email and password, but its credentials provider leaves hashing, reset, and verification to the application, and Auth.js is in maintenance. Better Auth has a Drizzle adapter and database sessions, which suits a long-lived leaderboard.

The browser never receives `DATABASE_URL` or `BETTER_AUTH_SECRET`. There are no `NEXT_PUBLIC_` secrets. Auth routes return 503 until those server variables exist.

Signup is invite-only. The first league is created for the bootstrap owner: the `OWNER_EMAIL` account when that variable is set, otherwise the first registered account. After that league exists, a new account needs a league invite code. The signup check runs on the Better Auth API, not only on the form.

Password reset and email verification stay off until an email provider is wired. `src/lib/email` is the Resend hook.

## Authorization

A member may see only the leagues they belong to.

The server data-access layer is the rule that application code must follow. `listLeaguesForUser`, `getLeagueForUser`, and `listLeagueResultsForUser` take the signed-in user id, load that user's active membership, and return nothing when the membership check fails.

Postgres row-level security is a second check. League queries run in a transaction that:

1. switches to the non-owner role `daily_league_app`
2. sets `app.current_user_id` for that transaction

The Render database user owns the tables, and a table owner bypasses row-level security. The app role does not own the tables, so the policies apply. If the session variable is missing, the policies deny the rows.

Better Auth uses the owner connection. Auth tables are not league-scoped. They are reachable only from the server, and the app role is not granted access to password hashes.

## Scoring

Each game's raw score is stored separately from the 0–100 league score. The scoring engine lives in `src/lib/scoring` and does not depend on leaderboard code. A new game can be added with a config. Leaderboard math averages normalized scores and does not name individual games.

The confirmed formulas are in [SCORING_SPEC.md](./SCORING_SPEC.md). Gray accepted those four curves on 29 December 2026.

Missing submissions are omitted from the average. They are not scored as zero. Participation is tracked separately. The league does not use placement points or Elo.

## Migrations

Schema changes are SQL migrations in `drizzle/`, applied with Drizzle's migrator. `npm run db:migrate` needs `DATABASE_URL`. On Render, the web service runs that command as `preDeployCommand` before the new version receives traffic.

Scoring formulas are applied in the application. The database stores the formula version and the parameters that were used, and it does not recompute scores in SQL.
