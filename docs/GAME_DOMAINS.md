# Game site domains (Chrome extension)

Research date: 30 December 2026.

These are the live origins the extension content scripts match. Catalog
`site_patterns` are seeded in migration `0005_one_tap_capture`. Custom games can
add their own patterns in the Add game form.

| Game | Official URL | Extension match patterns | Notes |
| --- | --- | --- | --- |
| **Krillion** | https://krillion.io/ | `https://krillion.io/*` | Confirmed live; share copies dive card text |
| **Noillirk** | https://noillirk.com/ | `https://noillirk.com/*`, `https://*.noillirk.com/*`, `https://playdaily.org/noillirk*` | Share links use `noillirk.com`; playdaily.org also serves a Noillirk path |
| **Fermi** | https://fermi.gg/ | `https://fermi.gg/*` | Confirmed live |
| **MapTap** | https://maptap.gg/ | `https://maptap.gg/*`, `https://www.maptap.gg/*` | `www` redirects to apex; both allowed |

Sources: HTTP HEAD checks on 30 Dec 2026; seeded `games.url` values from
migration `0002_configurable_games`; share text research in
`docs/SHARE_FORMATS.md`.
