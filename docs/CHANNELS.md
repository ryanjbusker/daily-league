# Channel adapters

How Daily League should accept scores from places other than the web form.
Every adapter’s job is the same: turn an inbound message into a call to the
shared ingest pipeline (`POST /api/ingest/{channel}` or the web Quick submit
action). Parsing, league resolution, scoring, and duplicates live in one place.

---

## Shared inbound contract

`POST /api/ingest/{channel}`

- Body JSON: `{ sender: { kind, value }, text?, images?, leagueId?, receivedAt?, externalId? }`
- Auth: `Authorization: Bearer <INGEST_WEBHOOK_SECRET>` **or**
  `X-Daily-League-Signature: sha256=<hmac of raw body with INGEST_WEBHOOK_HMAC_SECRET>`
- Response: ingest message id, parse outcomes, created result ids, `needs_review` items

Map the sender to a user via `linked_identities`. Unknown senders are recorded
as `needs_review`, never silently dropped.

Env vars:

| Variable | Purpose |
| --- | --- |
| `INGEST_WEBHOOK_SECRET` | Shared bearer token for adapters |
| `INGEST_WEBHOOK_HMAC_SECRET` | Optional HMAC key (preferred for public endpoints) |
| `INGEST_VISION_PROVIDER` | Optional. `openai` enables screenshot OCR |
| `OPENAI_API_KEY` | Used when vision provider is `openai` |

---

## (a) iMessage — recommended first messaging channel

### Goal

People text or forward share cards to a **league phone number**, or an agent
number sits in the group chat and reads pasted results.

### Inkbox (Gray already has this)

Inkbox supports iMessage in three setups
([docs](https://inkbox.ai/docs/capabilities/imessage)):

| Setup | 1:1 | Groups |
| --- | --- | --- |
| Dedicated number (Startup+) | Agent or human can start | Add the number to a group **without a code**, or start a group by messaging 2–20 people |
| Org shared numbers | Connect then wait for reply | Connect existing group with a one-time code, or start a group |
| Standard shared router | Human texts router first | **Not available** |

**Recommendation:** use a **dedicated Inkbox iMessage number** for the league
bot. Add that number to the friends’ group chat (or ask people to iMessage /
forward shares to it). The adapter:

1. Receives Inkbox webhook / polls conversations
2. Maps `from` E.164 → `linked_identities` (`kind=phone`)
3. Posts `{ channel: "imessage", text, images, sender }` to `/api/ingest/imessage`

Inkbox dedicated lines also fall back to SMS/RCS for non-Apple recipients and
can receive MMS media (useful for screenshots once vision is enabled).

### Alternatives

| Option | Notes |
| --- | --- |
| **BlueBubbles** on a Mac | Self-hosted iMessage bridge; powerful, but ops burden (always-on Mac, Apple ID risk) |
| **Sendblue** | Hosted iMessage API; commercial |
| **Twilio SMS** | Easy SMS, **not** iMessage blue bubbles; fine as a fallback for Android friends |

**Simplest robust path:** Inkbox dedicated number → group chat + 1:1 forwards →
ingest webhook. Skip BlueBubbles unless you need features Inkbox lacks.

---

## (b) Microsoft Teams

### Goal

A bot in a team channel reads every pasted share (not only @mentions) and
submits scores.

### What to register

1. **Microsoft Entra app + Azure Bot** with the Teams channel enabled  
   Messaging endpoint: `https://<app>/api/adapters/teams` (thin adapter that
   calls `/api/ingest/teams`).
2. **Teams app manifest** with Resource-Specific Consent (RSC):
   - `ChannelMessage.Read.Group` — receive all channel messages without @mention  
   - Optionally `ChatMessage.Read.Chat` for group chats  
   Declared under `authorization.permissions.resourceSpecific`, plus
   `webApplicationInfo.id` = Entra app id  
   ([Microsoft Learn: channel messages for bots](https://learn.microsoft.com/microsoftteams/platform/bots/how-to/conversations/channel-messages-for-bots-and-agents))
3. **Install the app in the team.** Team owners consent to RSC at install time.
   Org-wide Graph admin consent is separate (e.g. `User.Read`); RSC itself is
   granted per team on install, subject to tenant app policies.

### Adapter behaviour

- Ignore bot’s own messages
- Map Teams user AAD id → `linked_identities` (`kind=teams`)
- Map team/channel id → league (store in ingest config or a small mapping table later)
- Forward text (+ image URLs) to ingest

**Simplest robust path:** custom Teams app with RSC + Azure Bot, one channel per
league. Do not scrape Graph history first; live webhook delivery is enough for
daily scores.

---

## (c) Other chat apps

| Channel | Path | Notes |
| --- | --- | --- |
| **GroupMe** | Bot + callback URL | Map user_id → identity; one bot per group |
| **Discord** | Bot with `Message Content` intent | Guild/channel → league mapping |
| **Telegram** | Bot API `getUpdates` / webhook | Easy; privacy mode off in groups |
| **WhatsApp** | Meta Cloud API or a host like Twilio | Business account; media webhooks for screenshots |
| **Email** | Inbound parse (Resend/Postmark inbound) | Subject/body paste; map From → email identity |

Each adapter stays thin: authenticate to Daily League’s ingest webhook, normalize
sender + text + images, done.

---

## Rollout order

1. Web Quick submit (this milestone) — paste + optional screenshots  
2. Link phone/email on Profile; owner can verify on Manage  
3. Inkbox iMessage dedicated number  
4. Teams bot with RSC  
5. Discord / GroupMe / WhatsApp as the group actually uses them

---

## Screenshots / vision

Quick submit exposes image upload only when a vision provider is configured:

- `INGEST_VISION_PROVIDER=openai`
- `OPENAI_API_KEY=...`

Recommended starting point: **OpenAI vision** (`gpt-4o-mini` or similar) —
roughly well under **$0.01 per image** at current mini rates for a short prompt
that returns share text. The `VisionProvider` interface in
`src/lib/ingest/vision.ts` is pluggable so another vendor can be swapped in
without touching the UI.
