# Open questions

## Decided

- Scoring formulas, confirmed 29 December 2026: Krillion `raw / 700 * 100`, Noillirk `raw / 2500 * 100`, the Fermi log map, and MapTap `raw / 1000 * 100`.
- Render account: `ryanjbusker@gmail.com`, workspace My Workspace (`tea-cvhld4ggph6c73ccva4g`).
- Base paid plans: web `0.5c-512mb` and Postgres `0.1c-256mb`.
- Region: Ohio.
- Postgres 18, database name `daily_league`.
- Public URL for now: the Render URL. Auth uses `BETTER_AUTH_URL`, or `RENDER_EXTERNAL_URL` when that is unset.
- Game dates use Central Time, `America/Chicago`.
- Signup is invite-only.
- First owner bootstrap: if `OWNER_EMAIL` is set, only that email may create the first account. Otherwise the first registered account becomes owner of the first league, named Daily League. After that league exists, new accounts need a league invite code.
- No email provider yet. Verification and password-reset mail stay off. Resend can be added later through `src/lib/email`.
- Daily puzzles only.
- Leaderboard eligibility requires at least 50% participation.
- Score corrections need owner or admin approval.
- Krillion is always scored against 700.
- Avatars are an optional `https` URL for now.

## Still open

1. The database allow list is empty, so only Render's private network can connect. Local development uses a separate Postgres database.
2. Node is pinned to `24.24.0` in the Blueprint.
3. Which email provider should send verification and password-reset messages? Resend is the planned hook.
4. Should email verification be required later, once mail exists?
5. Where should avatar images be stored if uploads replace URL-only avatars?
