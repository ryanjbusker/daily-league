# Open questions

Nothing in this list has been created on Render. Gray needs to decide these before the app can be provisioned.

Gray confirmed the four scoring formulas on 29 December 2026: Krillion `raw / 700 * 100`, Noillirk `raw / 2500 * 100`, the Fermi log map, and MapTap `raw / 1000 * 100`.

## Render setup

1. Which Render workspace should own Daily League?
2. Which region? The Blueprint uses `oregon`. Region cannot change after the database or web service is created.
3. Confirm the compute plans. The Blueprint proposes web `0.5c-512mb` and Postgres `0.1c-256mb`. Free plans are a poor fit for a permanent leaderboard: a free web service spins down after inactivity, free Postgres expires after 30 days and has no backups, and `preDeployCommand` migrations require a paid web service.
4. Confirm Postgres major version `18` and database name `daily_league`. Neither can change after creation.
5. The database allow list is empty, so only Render's private network can connect. Should local development use a separate Postgres database, or should specific external IPs be allowed later?
6. Connect this repository as a Render Blueprint when the resources should be created. This project does not create them.
7. What public URL should auth use? Until a custom domain exists, the app can use Render's `RENDER_EXTERNAL_URL`. A custom domain needs `BETTER_AUTH_URL` set to that `https` origin.
8. Node is pinned to `24.24.0` in the Blueprint. Confirm that pin, or choose another supported version.

## Auth and email

9. Which email provider should send verification and password-reset messages?
10. Should anyone be able to register, or only people with a league invite?
11. Should email verification be required before a player can join a league?

## League rules

12. Who is the first league owner?
13. What timezone defines a game date? The four games do not all reset at the same moment. Krillion and MapTap follow the player's local day in their own products; Fermi resets at midnight Eastern; Noillirk resets at local midnight.
14. Should a league require a minimum number of submitted games before a player appears on the leaderboard?
15. Who may correct a submitted score, and does a correction need the league owner's approval?
16. Do archive or practice puzzles count? The current proposal counts only the daily puzzle.

## Scoring

17. Should a Krillion day whose achievable ceiling is below 700 still be scored against 700? Some secondary reports say a day can lack a 100-point answer. That claim is not on the official FAQ. The confirmed formula still uses 700.

## Later storage

18. Avatar images cannot live on the web service disk. Where should they be stored when profiles are built?
