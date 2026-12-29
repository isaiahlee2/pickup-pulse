# Pickup Pulse

**Find a pickup game near you, right now.** A live map of who's playing in Corvallis and on Seattle's Eastside: tap a pin, say "I'm in", show up. Live at **[pickuppulse.app](https://pickuppulse.app)** (18+, no download).

```
pickup-pulse/
├── app/                         Expo (SDK 57) React Native app, shipped as a website
│   ├── src/app/(tabs)/          Games (map + list) · Start a game · Crew · Me
│   ├── src/app/                 game, court, player, chat, inbox, check-in, invite, report, sign-in, account, alerts, privacy, terms
│   ├── src/components/          map, list sheet, area picker, game card, tab bar, icons, shared UI parts
│   ├── src/hooks/               live feed, join/leave actions, location, session, unread counts
│   ├── src/lib/                 theme, map style, Supabase client, sharing, time and distance math
│   └── public/                  web page shell, font, map library, sw.js (shows notifications)
└── supabase/
    ├── migrations/              database, run in order (see below)
    ├── functions/send-push/     sends browser notifications
    ├── email_templates/         the login code email, pasted into Supabase
    └── tests/                   215 checks + a 20-player race test
```

## Testing

- **App:** `bash tests/app/run_all.sh` clicks through everything with made-up data. See `tests/app/README.md`.
- **Database:** `bash supabase/tests/run_tests.sh`. See `supabase/tests/README.md`.
- **Code:** `cd app && npx tsc --noEmit && npx expo lint`.

## Accounts and notifications

- **Save your account with an email.** You still start with just a name. Adding an email lets you log in anywhere with a code. Email is only used for codes, never for game alerts.
- **Notifications while the site is closed.** New games nearby (max 5 a day), 30-minute reminders, cancellations, waitlist spots, who's in, "still going?", invites, messages and crew requests. Each one has its own switch in Me → Notifications, plus an area, a distance and quiet hours.
- **iPhone** only allows them from the home screen version, which starts signed out, so save an email first. The steps are in Me → Notifications; the app doesn't push iPhone people toward them, because it's a lot to ask.
- Sign out and delete account are in Me → Account. Privacy and terms pages are public.

- **Profile photos:** tap yours on the Me tab to add, frame or remove one. It's shrunk to a small JPEG in the browser, which strips hidden data like GPS. To take one down: Supabase → Storage → avatars, delete the file, then clear that person's `avatar_url`.

### Turning it on (once, in this order)

1. Set `CONTACT_EMAIL` in `app/src/lib/legal.ts`.
2. Supabase → Authentication → set up custom SMTP. The built-in sender only emails your own team.
3. Paste `supabase/email_templates/code.html` into the "Magic link or OTP" and "Change email address" templates.
4. Run `06_accounts_and_alerts.sql`.
5. Deploy `supabase/functions/send-push` as `send-push` with **Verify JWT off** (it checks its own password). It makes its own keys on first run.
6. Put the new site live.

## What's new in v3 (Dec 2026)

- **The map opens where you are.** Two areas so far, Corvallis and the Eastside. If location is off, or there are no courts nearby, it asks which area to show. Add a town in `app/src/lib/areas.ts` plus its courts in the database.
- **Courts near you sit in a list under the map:** games on now, then coming up, then quiet courts by distance. Drag it up for more list or down for more map. On a laptop it sits beside the map.
- **Calmer colors:** gray and white, with lime saved for games that are on and the main button. Colors live in `app/src/lib/theme.ts`, map colors in `app/src/lib/map-style.ts`.
- Every map button has a word on it. Posting opens from "Start a game".
- Devices that can't draw the map get the list on its own.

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
| `03_v2_1_features.sql` | 18+ check, ETAs, game and profile pages, inbox |
| `04_dms.sql` | Crew-only messages |
| `05_courts_two_areas.sql` | The court list: 9 in Corvallis, 23 on the Eastside. Safe to re-run |
| `06_accounts_and_alerts.sql` | Notification choices, devices, reminders, delete account, and the scheduled jobs (replaces the old `02_cron_jobs.sql`). Safe to re-run |
| `07_profile_photos.sql` | Photo storage and its rules, photos in players and profiles. Safe to re-run |

Tests need Postgres 16: `cd supabase/tests && ./run_tests.sh`, then `./race_test.sh`.

## Why the backend works the way it does (from v2)

1. **v1's schema had a bug** — the `friendships` table failed to create (Postgres doesn't allow `LEAST()` in a table constraint), so anything Crew-related had no table behind it.
2. **v1's security let players fake trust.** Tested against a real database: a signed-in user could insert a "verified" check-in from their couch, set their own trust score to 9999, and mark their own game verified with 50 check-ins. v2 revokes direct writes; check-ins, RSVPs, friend requests, and game status go through server functions only. All 3 attacks now fail (tests section 2).
3. **Most logic moved from Edge Functions into Postgres.** The 7 Edge Functions became 1. RSVPs lock the game row, so 20 simultaneous "I'm In" taps on the last spot produce exactly 1 confirmed + 19 waitlisted (`tests/race_test.sh`).
4. **Push uses standard web push.** v1 used Firebase's legacy endpoint, which Google retired. Web push is free, needs no app store, and the server makes its own keys.
5. **Privacy:** home location and push tokens moved to a private table; raw check-in GPS is visible only to its owner.
6. **Predictions use Pacific time.** v1 bucketed by UTC, which would have filed a Tuesday 6 PM run under Wednesday 1 AM.
7. **Tunable settings** (check-in radius, window length, post limits, extend reasons…) live in the `app_settings` table — edit in the dashboard, no redeploy.
8. **Posting limit is now 3 active posts** (was 1). With 2-day advance posting, a limit of 1 meant you couldn't post Saturday's game while playing Thursday. Change `max_active_posts` back to 1 if you disagree.

## Credits

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, tiles by [OpenFreeMap](https://openfreemap.org) (© OpenMapTiles), drawn with [MapLibre GL JS](https://maplibre.org). Font: Bricolage Grotesque (SIL Open Font License). Not affiliated with Oregon State University.

## Known limit: GPS spoofing

Server-side distance math stops people from **editing requests** to claim "verified." It does not stop a fake-GPS app from feeding the phone false coordinates — nothing that trusts phone GPS can. Current defenses: impossible-travel detection, rate limits, needing 3 *different* people to verify a game, and trust scores that accrue slowly. If spoofing shows up in the beta, the next step is device attestation (Play Integrity / App Attest).
