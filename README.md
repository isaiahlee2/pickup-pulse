# Pickup Pulse

**Find a pickup game near OSU, right now.** A live map of who's playing in Corvallis: tap a pin, say "I'm in", show up. Live at **[pickuppulse.app](https://pickuppulse.app)** (18+, no download).

```
pickup-pulse/
├── app/                         Expo (SDK 57) React Native app, shipped as a website
│   ├── src/app/(tabs)/          Games (map + list) · Post · Crew · Me
│   ├── src/app/                 game, court, player, chat, inbox, check-in, invite, report, sign-in
│   ├── src/components/          game card, map, map card, tab bar, icons, shared UI parts
│   ├── src/hooks/               live feed, join/leave actions, location, session, unread counts
│   ├── src/lib/                 theme, map style, Supabase client, sharing, time and distance math
│   └── public/                  web page shell, font, map library
└── supabase/
    ├── migrations/              database, run in order (see below)
    ├── functions/send-push/     push delivery (for a future phone app)
    └── tests/                   146 checks + a 20-player race test
```

## What's new in v3 (Dec 2026)

- **New look, "Sticker Pop":** thick outlines, hard shadows, one lime accent, one font, drawn icons instead of emoji. Colors live in `app/src/lib/theme.ts`.
- **The home screen is a map** of real Corvallis streets, kept quiet on purpose. Courts with no games show as faint pins. The list is one tap away, and shows automatically on devices that can't draw the map.
- Time chips (all / now / today / tomorrow / the day after), join from the map, in-app pop-ups, a real "not found" page.
- No database changes were needed for the redesign. `05_fix_court_locations.sql` is a separate data fix.

## Run it on your computer

```bash
cd app
cp .env.example .env        # paste the Supabase Project URL + publishable key
npm install
npx expo start --web
```

## Put a new version live

```bash
cd app
npx tsc --noEmit && npx expo lint
npm run build:web           # makes app/dist
```
Zip what's inside `app/dist` and drag it into Netlify → **Deploys**. If the database changed too, run that SQL first.

## Database

Run these in the Supabase SQL Editor, in order:

| File | What it does |
|---|---|
| `00_reset_dev_only.sql` | Deletes all app data. Never run this on the live project. |
| `01_schema_v2.sql` | Tables, security rules, all server logic |
| `02_cron_jobs.sql` | Every-minute game lifecycle, nightly predictions (fill in the project ref and secret first) |
| `03_v2_1_features.sql` | 18+ check, ETAs, game and profile pages, inbox |
| `04_dms.sql` | Crew-only messages |
| `05_fix_court_locations.sql` | Moves courts to their real positions |

Tests need Postgres 16: `cd supabase/tests && ./run_tests.sh`, then `./race_test.sh`.

## Why the backend works the way it does (from v2)

1. **v1's schema had a bug** — the `friendships` table failed to create (Postgres doesn't allow `LEAST()` in a table constraint), so anything Crew-related had no table behind it.
2. **v1's security let players fake trust.** Tested against a real database: a signed-in user could insert a "verified" check-in from their couch, set their own trust score to 9999, and mark their own game verified with 50 check-ins. v2 revokes direct writes; check-ins, RSVPs, friend requests, and game status go through server functions only. All 3 attacks now fail (tests section 2).
3. **Most logic moved from Edge Functions into Postgres.** The 7 Edge Functions became 1. RSVPs lock the game row, so 20 simultaneous "I'm In" taps on the last spot produce exactly 1 confirmed + 19 waitlisted (`tests/race_test.sh`).
4. **Push switched to Expo's push service.** v1 used Firebase's legacy endpoint, which Google retired. Expo's service handles iOS and Android with one token and is free.
5. **Privacy:** home location and push tokens moved to a private table; raw check-in GPS is visible only to its owner.
6. **Predictions use Pacific time.** v1 bucketed by UTC, which would have filed a Tuesday 6 PM run under Wednesday 1 AM.
7. **Tunable settings** (check-in radius, window length, post limits, extend reasons…) live in the `app_settings` table — edit in the dashboard, no redeploy.
8. **Posting limit is now 3 active posts** (was 1). With 2-day advance posting, a limit of 1 meant you couldn't post Saturday's game while playing Thursday. Change `max_active_posts` back to 1 if you disagree.

## Credits

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, tiles by [OpenFreeMap](https://openfreemap.org) (© OpenMapTiles), drawn with [MapLibre GL JS](https://maplibre.org). Font: Bricolage Grotesque (SIL Open Font License). Not affiliated with Oregon State University.

## Known limit: GPS spoofing

Server-side distance math stops people from **editing requests** to claim "verified." It does not stop a fake-GPS app from feeding the phone false coordinates — nothing that trusts phone GPS can. Current defenses: impossible-travel detection, rate limits, needing 3 *different* people to verify a game, and trust scores that accrue slowly. If spoofing shows up in the beta, the next step is device attestation (Play Integrity / App Attest).
