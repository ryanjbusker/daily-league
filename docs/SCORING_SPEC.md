# Scoring spec

Research date: 29 December 2026.

League scores run from 0 to 100. They reward the raw result of a daily puzzle. They do not use finishing place, position points, or Elo.

Each game keeps its raw score and its normalized score. A later formula change gets a new `scoring_configs` version. Old results keep the version that scored them.

This spec separates what the games publish from the league formulas. Gray confirmed the four league formulas on 29 December 2026. No curve was fitted to this friend group. Typical scores are not treated as the maximum.

## Shared rules

- Higher league scores are better, even when the game's own raw score is lower-is-better.
- Normalized scores are clamped to 0–100 and rounded to two decimal places.
- A missing submission is omitted from a league average. It is not stored or averaged as zero.
- Participation is counted separately from score.
- Players submit the score the game displays. Daily League does not re-solve the puzzle.

## Krillion

Sources:

- Official site: https://krillion.io/
- Official FAQ: https://krillion.io/faq

### Verified facts

- One daily dive. Seven prompts, the same for everyone. 25 seconds. One answer each.
- Rare answers score more. The homepage says every point sinks 10 metres, and 700 is the trench.
- The FAQ says answer sets are curated from dictionaries, wikis, and encyclopedias. Rarity comes from a familiarity database or from a model pass plus a manual pass.
- "One in a Krillion" is not chosen by rarity alone. "Too Clever" is a go-to obscure pick that is not actually obscure.
- Higher raw scores are better. The theoretical range is 0 to 700.

### Corroborated, not on the official FAQ text

Secondary guides that cite the game client give these tier points:

| Tier | Points |
| --- | --- |
| Miss | 0 |
| Plankton | 10 |
| Too Clever | 15 |
| Schooler | 30 |
| Rare | 60 |
| Deep Cut | 85 |
| One in a Krillion | 100 |

The same guides give day bands: 0–150 Plankton, 151–250 Schooler, 251–350 Rare, 351–449 Deep Cut, 450+ One in a Krillion. Scores are multiples of 5. Confidence in the exact tier integers is medium-high: they are widely repeated, and the official pages confirm the 700 maximum, but the tier table was not on the FAQ page fetched for this spec.

### Distributions

There is no official public score distribution.

A small DLEs.io tracker for late November and December 2026 showed a 14-day average around 309, with day averages roughly from 185 to 420. Reddit self-reports often sit around 250–350. Those samples are not a calibration set.

A secondary claim says some days have no 100-point answer, so the achievable ceiling can be below 700. That claim is not official. The confirmed formula still uses 700 unless Gray decides otherwise.

### League formula

Confirmed. Linear, higher is better, minimum 0, maximum 700:

```text
normalized = raw / 700 * 100
```

Example: 440 / 700 * 100 = 62.857…, stored as 62.86.

This does not invent a difficulty curve. Because typical scores sit well below 700, linear league scores will cluster. Gray accepted that linear map.

Confidence: high on format, maximum, and direction. Medium-high on the tier integers.

## Noillirk

Sources:

- Official site: https://noillirk.com/
- Scoring: https://noillirk.com/scoring
- How to play: https://noillirk.com/how-to-play

Noillirk is the reverse of Krillion: the most common answer wins. It is not affiliated with Krillion.

### Verified facts

- Daily puzzle: 10 prompts, 30 seconds, reset at local midnight.
- A pass or timeout scores 0.
- Bands and base points: Off the Board 10, Top 10 (#6–#10) 25, Top 5 (#4–#5) 50, Runner-up (#2–#3) 75, #1 Answer 100.
- Daily weights: questions 1–2 ×1, 3–5 ×2, 6–8 ×3, 9–10 ×4.
- A perfect Daily is 10 × 100 with those weights, which is 2,500.
- The official scoring page works a Daily total of 1,015.
- Higher raw scores are better. The theoretical range is 0 to 2,500.
- Crowd size and sky-climb height are presentations of points. Challenge modes compare people pulled, not points. The league uses Daily points.

### Distributions

raritygame.com collected official closed-daily boards. Through 29 December 2026 the page reported 2,775,432 runs and 15,742 perfects. Closed days with real fields showed daily averages roughly from 1,224 to 2,014, and per-question averages from 49.0 to 80.6. Perfect rates on those days were about 0.08% to 2.89%.

Later December rows on that page showed zero averages and look unclosed. Those zeros are not real scores.

A secondary claim says about 6% of players score 2,000 or more on one day. That is not an official distribution.

### League formula

Confirmed. Linear, higher is better, minimum 0, maximum 2,500:

```text
normalized = raw / 2500 * 100
```

Example: 1,015 / 2,500 * 100 = 40.60.

No curve was fitted to the public averages.

Confidence: high. The scoring page is official.

## Fermi

Sources:

- Official site: https://fermi.gg/
- Official about page: https://fermi.gg/about
- Live client bundles downloaded from fermi.gg on 29 December 2026

### Verified facts

- Three questions a day. One guess each. Reset at midnight Eastern.
- A question score is a multiple of the real answer. 1× is exact. 2× is half or double. 10× is ten times off.
- Lower raw scores are better.
- The official FAQ says the day's score is the average of the three questions. The official prose does not say whether that average is geometric or arithmetic, and it does not state a 1,000 cap.
- Puzzle numbers are not a fixed calendar offset (homepage `#158` is Dec 31, 2026 while `No. 005` is dated July 27, 2026). League game dates come from an explicit share date or the submission’s America/Chicago game day — never from a puzzle-number epoch.

### Verified from the live client

The client downloaded on 29 December 2026 does the following:

- A guess that is missing or not positive is treated as infinitely far off.
- Otherwise the question factor is `max(guess, answer) / min(guess, answer)`. The ratio is symmetric.
- The daily score is the geometric mean of the three factors.
- Each factor is clamped to the range 1 through 1,000. A non-finite factor is treated as 1,000. The daily score is also clamped to 1 through 1,000.
- Scores below 10 are displayed with two decimal places.
- The histogram uses a log scale.

A public result of 1.15, 1.01, and 1.25 displayed as 1.13. That matches a geometric mean of about 1.132 better than an arithmetic mean of about 1.137, which would display as 1.14. This is corroboration, not the primary source.

### The brief's 0.92 example is not a Fermi score

The product brief says 0.92× of a perfect 1.00× maps to 92.00. Fermi.gg does not report scores below 1.00. A perfect Fermi day is 1.00, and worse guesses produce larger multipliers.

The scoring engine still implements that closeness example, as `0.92 → 92.00`, so the brief stays executable. Fermi submissions are rejected below 1.00.

### Distributions

There is no official public distribution. A secondary KeepScore note says under 1.5× is usually a strong day, within 2× on all three is a good day, and one personal sample average was 2.1. That is not a calibration set.

### League formula

Confirmed. The raw score is multiplicative, and the game's own chart is logarithmic. A linear map of a 1–1,000 multiplier would put ordinary days near 100. A reciprocal such as `100 / raw` would make a day within 2× look like 50.

League map, lower is better, perfect 1, worst 1,000:

```text
normalized = 100 * (1 - log10(clamp(raw, 1, 1000)) / log10(1000))
```

| Displayed multiplier | League score |
| --- | --- |
| 1.00 | 100.00 |
| 1.50 | 94.13 |
| 2.00 | 89.97 |
| 10 | 66.67 |
| 100 | 33.33 |
| 1,000 | 0.00 |

This curve is a league formula. It is not a mechanic Fermi itself uses. Gray confirmed it.

Confidence: high on the ratio, the lower-is-better direction, the geometric mean, and the 1,000 cap, from the live client. The official prose only says "average."

## MapTap

Sources:

- Official FAQ: https://maptap.gg/faq.html
- Official site: https://maptap.gg/

### Verified facts

- Daily puzzle: 5 locations. Distance is straight-line kilometres.
- The current FAQ says a guess within 23 km scores 100. Many secondary guides still say 22 km. This spec uses the official FAQ.
- A miss of more than 16,250 km rounds to 0.
- The FAQ readout says 1,000 km scores 81. The chart labels say 100 km scores 98, 1,000 km scores 81, and 5,000 km scores 34.
- The FAQ page script labels this as the live scoring formula:

```text
score = 0                                         if km >= 16250
score = 100 * exp(-(km / 16250) * 3.5)            otherwise
```

- 23 km is about 99.51 and rounds to 100. 24 km is about 99.48 and rounds to 99. The 23 km line matches nearest-point rounding.
- Daily scores round to the nearest point. Versus, Showdown, and Free-for-All round up, so about 46 km can still be 100 in those modes.
- Weights: rounds 1–2 ×1, round 3 ×2, rounds 4–5 ×3. The Daily maximum is 1,000.
- Daily country bonus: same country floors the round at 25, same continent floors it at 10. The floor never lowers a score and never lifts it past 80:

```text
withFloor(raw, floor) = max(raw, min(floor + raw / 100 * (100 - floor), 80))
```

- The daily reset is local midnight.
- Practice scores differently: an average times 10, with no floors. The league uses the Daily total only.
- Higher raw scores are better.

### Distributions

An official home snapshot from search on 29 December 2026 showed 319,035 players, a global average of 845, and 774 perfects. A later fetch showed placeholders while the page loaded. 845 is a one-day snapshot, not a permanent average. Achievements start at 800. One shared result of 983 was claimed as better than 98% of players that day. That claim is anecdotal.

### League formula

Confirmed. Players submit the displayed Daily total from 0 to 1,000. The league does not recompute distance, floors, or weights.

```text
normalized = raw / 1000 * 100
```

Example: 845 / 1,000 * 100 = 84.50.

No curve was invented to spread the high end. Daily scores cluster high, and Gray accepted the linear map.

Confidence: high on the official FAQ anchors, weights, floors, 23 km line, and chart formula.

## Engine

`src/lib/scoring` implements:

- linear maps, higher or lower is better
- the closeness illustration
- the log-multiplier map
- piecewise curves, for a later custom formula
- a placeholder that refuses to score until it is configured

Each formula is unit-tested, including the 0 and 100 bounds. A new game can be scored from a config without changing leaderboard code.
