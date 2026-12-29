# Daily League

A permanent leaderboard for friends playing daily games.

Phase 1 covers the app scaffold, scoring research, the scoring engine, and the Postgres schema. Accounts, leagues, and submissions come later.

## Local development

```bash
npm install
npm test
npm run typecheck
npm run dev
```

The site runs without a database. Auth routes return 503 until `DATABASE_URL` and `BETTER_AUTH_SECRET` are set. Copy `.env.example` to `.env.local` for local secrets. Never commit secret values, and never expose them through `NEXT_PUBLIC_` variables.

To apply the schema to a local Postgres database:

```bash
npm run db:migrate
```

## Docs

- [Architecture](docs/ARCHITECTURE.md)
- [Database](docs/DATABASE.md)
- [Scoring spec](docs/SCORING_SPEC.md)
- [Roadmap](docs/ROADMAP.md)
- [Open questions](docs/OPEN_QUESTIONS.md)

## Hosting

The intended host is Render: one web service and one Postgres database, described in `render.yaml`. Creating those resources is a separate step. See the open questions before provisioning.
