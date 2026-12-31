# Share formats

Research date: 30 December 2026.

Daily League parsers turn a game’s **Share / Copy result** text into
`{ game, gameDate, rawScore, rawMetadata }`. Formats below are taken from
public sources. Anything not found in a real share is marked **unverified**.

Players still submit the score the game displays. The league stores that raw
value and normalizes it with `scoring_configs`.

---

## Krillion (`krillion`) — verified

**Sources**

- [Krillionaire scoring guide](https://krillionaire.app/krillion-scoring) (8 Dec 2026) — annotated share example
- [Mindclub Krillion](https://mindclub.in/krillion/) — clipboard example
- [Krillion glossary](https://krillion.wiki/guides/krillion-glossary) (15 Oct 2026) — share anatomy; Daily #1 = 16 Jul 2026
- [Shared Gaming Lab](https://thesharedgaminglab.com/daily/krillion) — share logging notes

**Examples (real)**

One-line form (Krillionaire):

```text
Krillion #146 🦐 375  🦑🏮🐟🌟🫧🦑🐟
```

Multi-line form (Mindclub):

```text
Krillion #120 🦐
430

🦐🐙🐟🦑🐠🐳🦐
```

Unlimited / archive shares use `Krillion ∞` (or similar) instead of a dive
number. Those are **not** the daily and should be rejected for league play.

**Parsed fields**

| Field | Source |
| --- | --- |
| Puzzle number | `#146` / `#120` → `rawMetadata.puzzleNumber` only |
| Raw score | `375` / `430` (0–700) |
| Tier emojis | Second token row → `rawMetadata.tiers` |
| Game date | Explicit date in the share text if present; otherwise the submission’s league game day (`America/Chicago`). Puzzle numbers are **not** converted to dates. |

**Confidence:** high on name, score, and emoji row.

---

## Noillirk (`noillirk`) — verified (people → points)

**Sources**

- [Official how to play](https://noillirk.com/how-to-play) — share text example
- [Official home / scoring](https://noillirk.com/) — bands, weights, people = points/25
- League scoring spec: Daily points 0–2500 (`docs/SCORING_SPEC.md`)

**Example (real, official how-to-play)**

```text
Noillirk #12 · 🧍40/100
🔵⚪🟣🔵🟠⚪🟣⚫🟡🔵
Close Call
noillirk.com/c/…
```

Unlimited / challenge variants exist (`Noillirk Unlimited · 🧍38/100`, …).
Only numbered Daily shares count for the league.

**Parsed fields**

| Field | Source |
| --- | --- |
| Puzzle number | `#12` → `rawMetadata.puzzleNumber` only |
| People pulled | `40` in `🧍40/100` |
| Raw score | **people × 25** → points (official: every 25 points pulls one person; perfect Daily = 100 people = 2500 points) |
| Title | e.g. `Close Call` → `rawMetadata.title` |
| Circles | colour row → `rawMetadata.bands` |
| Game date | Explicit date in the share text if present; otherwise the submission’s league game day (`America/Chicago`). Puzzle numbers are **not** converted to dates. |

**Caveat:** Share text shows people, not the points total. Points are recovered
as `people * 25`, which matches the published mapping when points are multiples
of 25. If Noillirk ever shows points in the share card, prefer that number.

**Confidence:** high on layout; high on people→points mapping from official scoring.

---

## Fermi (`fermi`) — verified

**Sources**

- [Threads @poodrig](https://www.threads.com/@poodrig/post/DdYeCFFF81E/fermi-no-score-top-fermi-gg-s-daily/) (17 Sep 2026) — pasted share
- [Reddit r/northernlion](https://www.reddit.com/r/northernlion/comments/1w2nr36/found_a_new_dle_that_nl_would_be_really_good_at/) (30 Aug 2026) — comment paste
- [dle.wtf Fermi notes](https://dle.wtf/fermi) / [Pickdle](https://pickdle.org/games/fermi-gg) — scoring description
- Live fermi.gg homepage (31 Dec 2026) — `Fermi #158 - December 31, 2026`; example `Fermi No. 005 - July 27th, 2026`
- Live client notes in `docs/SCORING_SPEC.md`

**Examples (real)**

```text
Fermi · No. 53
01  1.07×
02  2.74×
03  1.34×
─────────
1.72× score · top 3%
fermi.gg/s/daily
```

```text
Fermi · No. 36
01 1.26×
02 1.17×
03 1.50×
─────────
1.31× score · top 2%
```

**Parsed fields**

| Field | Source |
| --- | --- |
| Puzzle number | `No. 53` → `rawMetadata.puzzleNumber` only |
| Raw score | Day multiplier before `score` (`1.72`) — lower is better |
| Per-question factors | `01`/`02`/`03` lines → `rawMetadata.factors` |
| Percentile | optional `top 3%` → `rawMetadata.percentile` |
| Game date | Explicit date in the share / title if present (e.g. `December 31, 2026`); otherwise the submission’s league game day (`America/Chicago`) |

**Do not use a puzzle-number epoch.** Fermi’s numbering is not a fixed calendar offset: `#158` is December 31, 2026 on the live site, but `No. 005 - July 27th, 2026` implies a different day-1 than any constant that would put `#158` on Dec 31. Puzzles drop at midnight ET; the league still records the Central Time game day of the submission when the share has no date.

**Confidence:** high on text shape and raw multiplier; high on “use share date or submission day,” never invent a date from the puzzle number.

---

## MapTap (`maptap`) — verified

**Sources**

- [TechCrunch](https://techcrunch.com/2026/06/18/maptap-a-daily-geography-game-is-my-new-wordle/) (18 Jun 2026) — author paste
- [Lineup MapTap](https://lineu.ps/games/maptap) — annotated share
- [maptap-scoreboard README](https://github.com/AndreWeigel/maptap-scoreboard) — WhatsApp bot parser notes

**Examples (real)**

```text
www.maptap.gg June 18
100🎯 90🎉 97🔥 85🌟 63🤨
Final score: 828
```

```text
www.maptap.gg July 20
88🎉 96🔥 97🔥 97😱 7😱
Final score: 690
```

**Parsed fields**

| Field | Source |
| --- | --- |
| Calendar date | Header `Month Day` (year from message `receivedAt`, or current league year) |
| Round scores | Five integers before `Final score` → `rawMetadata.rounds` |
| Raw score | `Final score: N` (0–1000) |

Player maps / best-of shares that link to a custom map (no daily date header)
should be rejected.

**Confidence:** high.

---

## Custom games (Add game form)

Managers can attach a **parser config** on a league-owned game:

- `none` — Quick submit will not auto-detect this game
- `regex` — pattern with named groups `score` and optional `puzzle` / `date`

Builtin catalog parsers always win for the four seeded slugs. Regex configs are
for new games so they do not need a code change. `puzzleEpoch` on a regex config
is ignored for dating (kept only so older saved configs still load); use a
`date` group or the submission league game day.

---

## Multi-paste splitting

Inbound text may contain several shares. The splitter looks for known game
headers (`Krillion`, `Noillirk`, `Fermi`, `maptap.gg`, or a configured custom
header) and cuts between them. Leftover text with no match is stored as
`needs_review` on the ingest message — never silently dropped.
