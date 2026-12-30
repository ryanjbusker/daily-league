# Daily League

A private leaderboard for friends playing daily games.

Players sign in, join a league with an invite code, submit raw daily scores, and see a 0–100 leaderboard. Game dates use Central Time, `America/Chicago`.

## Local development

```bash
npm install
npm test
npm run typecheck
npm run dev
```

The site needs `DATABASE_URL` and `BETTER_AUTH_SECRET`. Copy `.env.example` to `.env.local`. Never commit secret values, and never expose them through `NEXT_PUBLIC_` variables.

Apply the schema with:

```bash
npm run db:migrate
```

Integration tests use `TEST_DATABASE_URL`, or `daily_league_test` on local Postgres when that variable is unset.

## First owner

Signup is invite-only, with one bootstrap rule:

- If `OWNER_EMAIL` is set, only that email may create the first account.
- If `OWNER_EMAIL` is unset, the first registered account may do that.
- That account becomes owner of the first league, named Daily League.
- After that league exists, every new account needs a league invite code.

There is no email provider yet. Verification and password-reset mail stay off. `src/lib/email` is the hook for Resend later.

## Docs

- [Architecture](docs/ARCHITECTURE.md)
- [Database](docs/DATABASE.md)
- [Scoring spec](docs/SCORING_SPEC.md)
- [iOS app (Expo / EAS / TestFlight)](docs/IOS_APP.md)
- [Roadmap](docs/ROADMAP.md)
- [Open questions](docs/OPEN_QUESTIONS.md)

## Hosting

The host is Render: one web service and one Postgres database in Ohio, described in `render.yaml`. The public URL is the Render URL until a custom domain exists.
