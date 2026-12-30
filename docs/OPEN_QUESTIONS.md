# Open questions

Nothing in this list has been created on Render.

## Decided

- Scoring formulas, confirmed 29 December 2026: Krillion `raw / 700 * 100`, Noillirk `raw / 2500 * 100`, the Fermi log map, and MapTap `raw / 1000 * 100`.
- Render account: `ryanjbusker@gmail.com`, workspace My Workspace (`tea-cvhld4ggph6c73ccva4g`).
- Base paid plans: web `0.5c-512mb` and Postgres `0.1c-256mb`.
- Public URL for now: the Render URL. Auth uses `RENDER_EXTERNAL_URL` until a custom domain exists.
- Game dates use Central Time, `America/Chicago`.

## Still open

1. Which region? The Blueprint uses `oregon`. Region cannot change after the database or web service is created.
2. Confirm Postgres major version `18` and database name `daily_league`. Neither can change after creation.
3. The database allow list is empty, so only Render's private network can connect. Local development can use a separate Postgres database unless external IPs should be allowed later.
4. Connect this repository as a Render Blueprint when the resources should be created. This project does not create them.
5. Node is pinned to `24.24.0` in the Blueprint. Confirm that pin, or choose another supported version.
6. Which email provider should send verification and password-reset messages?
7. Should anyone be able to register, or only people with a league invite?
8. Should email verification be required before a player can join a league?
9. Who is the first league owner?
10. Should a league require a minimum number of submitted games before a player appears on the leaderboard?
11. Who may correct a submitted score, and does a correction need the league owner's approval?
12. Do archive or practice puzzles count? The current proposal counts only the daily puzzle.
13. Should a Krillion day whose achievable ceiling is below 700 still be scored against 700? Some secondary reports say a day can lack a 100-point answer. That claim is not on the official FAQ. The confirmed formula still uses 700.
14. Avatar images cannot live on the web service disk. Where should they be stored when profiles are built?
