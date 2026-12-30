# Database

Daily League uses Render Postgres. Migrations are `drizzle/0000_init.sql` and `drizzle/0001_league_play.sql`. Drizzle's schema mirror is `src/lib/db/schema.ts`.

Apply migrations with:

```bash
npm run db:migrate
```

`DATABASE_URL` must be set. On Render, use the internal connection string. The Blueprint sets the database allow list to internal access only.

## Why these tools

Drizzle migrations are SQL files with a journal. The checked-in migration is the source of truth, including row-level security, roles, and seed rows. Prisma can also migrate Postgres, but the authorization rules here are SQL policies, so a SQL migration keeps them visible.

## Auth tables

Better Auth requires these tables. Column names are snake_case. The Drizzle schema exposes the camelCase field names Better Auth expects.

### `user`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | text | Primary key |
| `name` | text | |
| `email` | text | Unique |
| `email_verified` | boolean | |
| `image` | text | Optional |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

### `session`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | text | Primary key |
| `user_id` | text | References `user` |
| `token` | text | Unique |
| `expires_at` | timestamptz | |
| `ip_address` | text | Optional |
| `user_agent` | text | Optional |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

### `account`

One row per sign-in method. Email and password uses `provider_id = 'credential'`. The password hash is stored here, not on `user`.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | text | Primary key |
| `user_id` | text | References `user` |
| `account_id` | text | Provider account id |
| `provider_id` | text | |
| `password` | text | Hash for credential accounts |
| token columns | text / timestamptz | Optional, for providers added later |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

### `verification`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | text | Primary key |
| `identifier` | text | |
| `value` | text | |
| `expires_at` | timestamptz | |
| `created_at` | timestamptz | Optional |
| `updated_at` | timestamptz | Optional |

## League tables

### `profiles`

| Column | Type | Notes |
| --- | --- | --- |
| `user_id` | text | Primary key, references `user` |
| `username` | text | Unique |
| `display_name` | text | |
| `avatar_url` | text | Optional. The web filesystem is ephemeral, so avatars need object storage later. |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

### `games`

Seeded with `krillion`, `noillirk`, `fermi`, and `maptap`.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `slug` | text | Unique |
| `name` | text | |
| `description` | text | |
| `active` | boolean | |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

### `scoring_configs`

A game can gain a new formula version without rewriting old results. Each result points at the config that produced it.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `game_id` | uuid | References `games` |
| `version` | integer | Unique per game |
| `formula_type` | text | `linear`, `closeness`, `log_multiplier`, `piecewise`, `placeholder` |
| `direction` | text | `higher_is_better` or `lower_is_better` |
| `min_raw` | numeric | |
| `max_raw` | numeric | |
| `params` | jsonb | Formula parameters |
| `effective_from` | timestamptz | |
| `created_at` | timestamptz | |

Version 1 seeds match the confirmed formulas in [SCORING_SPEC.md](./SCORING_SPEC.md):

| Game | Formula | Range |
| --- | --- | --- |
| Krillion | linear, higher is better | 0–700 |
| Noillirk | linear, higher is better | 0–2500 |
| Fermi | log multiplier, lower is better | 1–1000, perfect 1, worst 1000 |
| MapTap | linear, higher is better | 0–1000 |

### `leagues`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `name` | text | |
| `owner_user_id` | text | References `user` |
| `invite_code` | text | Unique |
| `settings` | jsonb | League options such as minimum participation, once Gray decides them |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

### `league_members`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `league_id` | uuid | References `leagues` |
| `user_id` | text | References `user` |
| `role` | text | `owner`, `admin`, or `member` |
| `status` | text | `active`, `invited`, or `left` |
| `joined_at` | timestamptz | |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

`(league_id, user_id)` is unique.

### `league_games`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `league_id` | uuid | References `leagues` |
| `game_id` | uuid | References `games` |
| `scoring_config_id` | uuid | Optional override. Null means the game's current config. |
| `weight` | numeric | Greater than 0. Equal weights are the starting point. |
| `active` | boolean | |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

### `game_results`

Raw and normalized scores are stored separately. A correction marks the old row `superseded` and inserts a new `active` row. History is kept.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `user_id` | text | References `user` |
| `league_id` | uuid | References `leagues` |
| `game_id` | uuid | References `games` |
| `game_date` | date | The league puzzle day in Central Time, `America/Chicago`. |
| `raw_score` | numeric | The score the game displayed |
| `normalized_score` | numeric | 0–100 |
| `scoring_config_id` | uuid | References `scoring_configs` |
| `formula_version` | integer | Copied from the config |
| `raw_metadata` | jsonb | Optional submission detail |
| `status` | text | `active`, `superseded`, or `void` |
| `submitted_at` | timestamptz | |
| `created_at` | timestamptz | |
| `updated_at` | timestamptz | |

One active result is allowed per user, league, game, and date.

### `score_corrections`

A player asks to change one of their active scores. An owner or admin approves or rejects the request. Approval marks the old result `superseded` and inserts a new active row.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | Primary key |
| `result_id` | uuid | The active result being corrected |
| `league_id` | uuid | References `leagues` |
| `requested_by` | text | The player |
| `proposed_raw` | numeric | |
| `proposed_normalized` | numeric | 0–100 |
| `scoring_config_id` | uuid | Config used for the proposed score |
| `formula_version` | integer | |
| `status` | text | `pending`, `approved`, or `rejected` |
| `reviewed_by` | text | Owner or admin |
| `reviewed_at` | timestamptz | |

Only one pending correction is allowed per result.

### `signup_invites`

Holds the invite code from a successful signup check until the new account is joined to that league. The owner connection writes this table. It is not granted to the app role.

## Authorization

Application queries go through `src/lib/db/access.ts`. Those functions require a user id and filter by active membership.

Row-level security repeats that rule for the `daily_league_app` role:

- A user can read leagues, members, league games, and results only for leagues where they have an active membership.
- A user can read their own profile and profiles of people who share an active league.
- Only the league owner can add members or change league games.
- A member can insert a result only for themselves, and only in a league they belong to.
- The game catalog and scoring configs are readable by a signed-in user.

`app.current_user_id()` reads the transaction setting `app.current_user_id`. Membership checks use `SECURITY DEFINER` functions so policies do not recurse through `league_members`.

The migration creates `daily_league_app` as a `NOLOGIN` role and grants it to the database user. League queries `SET LOCAL ROLE daily_league_app`. Auth and migrations keep using the owner connection.

Auth tables do not use league policies. The app role has no grant on `account`, so a league query cannot read password hashes.

## Local database

The Blueprint database accepts internal Render connections only. Local development needs a separate Postgres database, not the Render instance, unless Gray later adds an external allow-list entry.
