# iPhone Shortcut: Submit to Daily League

Use the Share Sheet to POST share text with your personal API token.

## 1. Create a token

1. Sign in on Daily League (phone Safari is fine).
2. Open **Your leagues**.
3. Under **Connect Chrome extension**, create a token named e.g. `iPhone Shortcut`.
4. Copy the `dl_…` value (shown once). Store it in iOS Notes or Shortcuts itself.

## 2. Build the Shortcut

1. Open the **Shortcuts** app → **+** → name it **Submit to Daily League**.
2. Tap the info (ⓘ) button → turn on **Show in Share Sheet** → set **Share Sheet Types** to **Text** (and optionally URLs).
3. Add actions in order:

### Action A — Receive input

- If the shortcut opens from Share Sheet, the first action is already
  **Receive [Text] input from [Share Sheet]**.
- Keep that. Rename the Magic Variable if you want (e.g. `Share Text`).

### Action B — Get Contents of URL

Add **Get Contents of URL** with:

| Field | Value |
| --- | --- |
| URL | `https://daily-league.onrender.com/api/ingest/shortcut` |
| Method | POST |
| Headers | `Authorization` = `Bearer dl_YOUR_TOKEN_HERE` |
| Headers | `Content-Type` = `application/json` |
| Request Body | JSON |
| JSON fields | `text` → the Share Text Magic Variable |

A send with no `leagueId` is recorded in every league the account belongs to.

### Action C — Show result (optional)

- Add **Show Result** or **Show Notification** using the response body so you
  can see `submitted` vs `needs_review`.

4. Tap **Done**.

## 3. Use it

1. Play a daily game and tap **Share** → **Copy**, or share the text into the
   Share Sheet.
2. Choose **Submit to Daily League**.
3. Scores land through the same ingest pipeline as the website (duplicates and
   scoring rules unchanged).

## Notes

- The endpoint accepts JSON or form bodies; Shortcuts JSON is simplest.
- Revoke the token anytime on the profile page if the phone is lost.
- We do not ship a signed `.shortcut` file; this step-by-step is the supported path.
