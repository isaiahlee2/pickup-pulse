# App walk-throughs

Scripts that open the built app in Chrome and click through it like a person, using made-up data. They never touch the live site or database.

```bash
cd app && npm install && npm run build:web && cd ..
pip install playwright pillow        # uses the Chrome already on the machine; set CHROME=/path if it's elsewhere
bash tests/app/run_all.sh
```

Screenshots land in `tests/app/shots/`. **Look at them**, don't just trust the text: `_sheet*.jpg` shows several screens at once.

- `walk_map.py` - map, list, areas, posting, every screen, no location, no map, small phone, laptop
- `walk_accounts.py` - email codes, notifications, sign out, delete account, iPhone
- `walk_courts_photos.py` - court pages opened from the map, profile photos
- `walk_colors.py` - map colors and the strip behind the phone clock
- `mock.py` - the pretend Supabase. When the app calls something new, add it here.

Expected noise: 403 and 422 in `walk_accounts` (wrong code, email already taken) and 500 in `walk_courts_photos` (a failed upload) are on purpose.

Not covered: real map tiles (they're blocked in tests, so the map ground is plain), real emails, real notifications, a real iPhone.
