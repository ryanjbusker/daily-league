# Daily League iOS app (Expo)

Native iPhone app + **Share Extension** so any game’s Share sheet can submit a
score to Daily League. Built with Expo (SDK 58), TypeScript, expo-router, and
[`expo-share-extension`](https://github.com/MaxAst/expo-share-extension). Cloud
builds via **EAS** — no Mac required on your desk.

App code lives in `/mobile`. Bundle ID: `com.ryanjbusker.dailyleague`.  
Share Extension ID: `com.ryanjbusker.dailyleague.ShareExtension` (suffix is fixed by
`expo-share-extension`; not a custom `.share` identifier).  
App Group: `group.com.ryanjbusker.dailyleague`.

---

## What Gray must provide (accounts & secrets)

Do **not** create these for Gray; Gray creates them and pastes values where noted.

| Item | Who | Where it goes |
| --- | --- | --- |
| **Expo account** | Gray signs up at [expo.dev](https://expo.dev) | Used for `eas login` or `EXPO_TOKEN` |
| **Expo access token** (optional CI) | Expo → Account settings → Access tokens | Shell env `EXPO_TOKEN` (never commit) |
| **EAS project** | Created once via `eas init` / first build | Writes `extra.eas.projectId` into `mobile/app.config.ts` (or Expo dashboard) |
| **Apple Developer Program** membership | Gray already has this | Used by EAS to manage certs/profiles |
| **Apple ID** (for interactive credential flow) **or** **App Store Connect API key** | Apple Developer / ASC | EAS prompts on first `eas build` / `eas credentials`, **or** set ASC API key in Expo dashboard / `eas secret` |
| **ASC App Store Connect App ID** (numeric) | After creating the iOS app in App Store Connect | `mobile/eas.json` → `submit.production.ios.ascAppId` |
| **Apple Team ID** | Apple Developer → Membership | `mobile/eas.json` → `submit.production.ios.appleTeamId` |
| **Personal API tokens on the web app** | Separate PR (profile Connect section) | Players mint tokens in the web UI; the iOS app never ships a shared webhook secret |

EAS can manage distribution certs, provisioning profiles (including the Share
Extension target), and push credentials. Prefer letting EAS create them.

---

## One-time setup

From a machine with Node 20+ (Cloud Agent, laptop, or CI):

```bash
cd mobile
npm install
npx eas-cli@latest login          # or: export EXPO_TOKEN=…
npx eas-cli@latest init           # link/create EAS project; accept writing projectId
```

Replace placeholders in `eas.json`:

- `REPLACE_WITH_APP_STORE_CONNECT_APP_ID`
- `REPLACE_WITH_APPLE_TEAM_ID`

Replace `REPLACE_WITH_EAS_PROJECT_ID` in `app.config.ts` if `eas init` did not.

In [App Store Connect](https://appstoreconnect.apple.com):

1. Create a new iOS app with bundle ID `com.ryanjbusker.dailyleague`.
2. Note the numeric Apple ID of that app → `ascAppId`.
3. Ensure the App Group `group.com.ryanjbusker.dailyleague` exists under
   Certificates, Identifiers & Profiles (EAS usually creates this when
   credentials are generated; confirm if the first build complains).

---

## Build (TestFlight / production)

```bash
cd mobile
npx eas-cli@latest build -p ios --profile production
```

On first run, EAS asks Gray to sign in with Apple (or use an ASC API key) and
generates credentials for:

- `com.ryanjbusker.dailyleague`
- `com.ryanjbusker.dailyleague.ShareExtension`

Wait for the cloud build to finish (Expo dashboard or CLI).

### Internal / preview builds

```bash
npx eas-cli@latest build -p ios --profile preview      # ad hoc / internal
npx eas-cli@latest build -p ios --profile development  # dev client
```

---

## Submit to TestFlight

```bash
cd mobile
npx eas-cli@latest submit -p ios --profile production --latest
```

Then in App Store Connect → TestFlight:

1. Wait for processing.
2. Add internal testers (and external groups if desired).
3. Install via TestFlight on a physical iPhone.

---

## How auth & submit work

1. Player opens the web app → Profile → **Connect** → creates a personal API token
   (hashed server-side; shown once). Parallel PR owns this.
2. In the iOS app, paste the token (or open `dailyleague://connect?token=…`).
3. The app stores the token in **SecureStore** and mirrors it into the **App Group**
   file `personal-api-token.txt` so the Share Extension can read it.
4. Share Extension / Quick paste → `POST /api/ingest/ios` with
   `Authorization: Bearer <token>` and `{ text, images? }`.
5. Home screen loads `GET /api/me` (and today’s submissions when the route exists).

### Server endpoints this app expects

| Method | Path | Status on `main` (before token PR) |
| --- | --- | --- |
| `POST` | `/api/ingest/ios` | **Missing** — needs token-authenticated ingest (parallel work / follow-up) |
| `GET` | `/api/me` | **Missing** — profile + leagues + optional today |
| `GET` | `/api/me/today` | **Missing** — optional; may be folded into `/api/me` |
| `POST` | `/api/results/undo` | **Missing** — Undo button no-ops gracefully if absent |
| `POST` | `/api/ingest/{channel}` | Exists today, but uses **shared webhook secret**, not player tokens — do not put that secret in the app |

Until the token routes land, the app still builds and installs; connect/submit
will show clear “route missing / not connected” errors.

---

## Local verification (no Mac compile)

```bash
cd mobile
npm test
npx tsc --noEmit
npx expo-doctor
npx expo prebuild -p ios --clean   # generates ios/ + Share Extension target
```

`prebuild` proves the config plugin wired the extension; linking/signing still
happen on EAS macOS builders.

---

## Deep link

- Scheme: `dailyleague`
- Connect: `dailyleague://connect?token=<personal-api-token>`
