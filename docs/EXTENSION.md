# Chrome extension (Daily League Capture)

Manifest V3 extension in `/extension`. It watches Share / clipboard on the
catalog game sites, then POSTs share text to `POST /api/ingest/extension`
(server-side parsers — no duplicate parsing in the extension).

## Game domains

See `docs/GAME_DOMAINS.md`. Seeded patterns:

- Krillion → `https://krillion.io/*`
- Noillirk → `https://noillirk.com/*`, `https://playdaily.org/noillirk*`
- Fermi → `https://fermi.gg/*`
- MapTap → `https://maptap.gg/*`, `https://www.maptap.gg/*`

Custom games can add Chrome match patterns in the Add game form; the extension
fetches them from `GET /api/extension/games` and registers content scripts
dynamically.

## Install (Load unpacked from zip)

1. On Daily League → **Your leagues** → **Connect Chrome extension**, click
   **Download extension (.zip)** (or open `/downloads/daily-league-extension.zip`).
2. Unzip the file. You should see an `extension/` folder with `manifest.json`.
3. Open `chrome://extensions`, enable **Developer mode**.
4. **Load unpacked** → select the unzipped `extension` folder.
5. Click **Create token** on the profile page (copy it — shown once), open the
   extension popup, paste the token, Save.
   - Or click **Open connect page** in the popup (passes the extension id) and
     use **Send to extension** after creating a token.

## Settings

- **Auto-submit on copy** (default on): capture → submit → toast with Undo (2 min).
- Off: toast shows **Submit** first.

## Permissions

Host access is limited to the game domains above plus the app origin
(`daily-league.onrender.com` / localhost). Optional host permission is only used
when you add custom game patterns.

## Chrome Web Store (later)

1. Pay the one-time **$5** Chrome Web Store developer registration fee.
2. Zip with `npm run extension:zip` (same artifact as the download link).
3. Create a listing, upload the zip, set privacy policy URL, submit for review.
4. After approval, users install from the Store instead of Load unpacked.

## Build

```bash
npm run extension:zip
# → public/downloads/daily-league-extension.zip
```
