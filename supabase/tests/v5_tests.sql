-- ============================================================
-- PICKUP PULSE — v5 tests (notifications, alert choices, account deletion)
-- ============================================================
\set QUIET on
\set ON_ERROR_STOP off
SET client_min_messages = notice;
CREATE SCHEMA t;
GRANT USAGE ON SCHEMA t TO authenticated, anon;
CREATE FUNCTION t.ok(cond boolean, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN RAISE NOTICE '%', CASE WHEN cond THEN 'PASS  ' ELSE 'FAIL  ' END || label; END $$;
CREATE FUNCTION t.fails(sql text, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN EXECUTE sql; RAISE NOTICE 'FAIL  % (was allowed)', label;
EXCEPTION WHEN OTHERS THEN RAISE NOTICE 'PASS  % → blocked: %', label, left(SQLERRM, 70); END $$;
CREATE FUNCTION t.as_user(u uuid) RETURNS void LANGUAGE sql AS $$ SELECT set_config('request.jwt.claim.sub', u::text, false) $$;
-- noon / 11 PM Pacific today, so quiet-hour checks don't depend on when tests run
CREATE FUNCTION t.at(h int) RETURNS timestamptz LANGUAGE sql AS $$ SELECT (date_trunc('day', now() AT TIME ZONE 'America/Los_Angeles') + make_interval(hours => h)) AT TIME ZONE 'America/Los_Angeles' $$;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA t TO authenticated, anon;

INSERT INTO auth.users (id, email, raw_user_meta_data) SELECT ('dddddddd-0000-0000-0000-00000000000' || n)::uuid, NULL,
  jsonb_build_object('adult_confirmed', true, 'full_name', nm) FROM (VALUES (1,'Ana'),(2,'Ben'),(3,'Cal'),(4,'Dee'),(5,'Eli')) v(n,nm);
\set A '''dddddddd-0000-0000-0000-000000000001'''
\set B '''dddddddd-0000-0000-0000-000000000002'''
\set C '''dddddddd-0000-0000-0000-000000000003'''
\set D '''dddddddd-0000-0000-0000-000000000004'''
\set E '''dddddddd-0000-0000-0000-000000000005'''
\set KEY '''BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM'''
\set AU '''tBHItJI5svbpez7KI4CCXg'''
INSERT INTO public.friendships (requester_id, addressee_id, status) VALUES (:A, :B, 'accepted');
CREATE FUNCTION t.later(iv interval) RETURNS void LANGUAGE sql AS $$ UPDATE public.notifications SET created_at = t.at(12) + iv WHERE push_state = 'pending' $$;

\echo
\echo '== 1. Devices =='
SET ROLE authenticated; SELECT t.as_user(:A);
SELECT public.save_push_subscription('https://web.push.apple.com/aaa', :KEY, :AU);
SELECT public.save_push_subscription('https://fcm.googleapis.com/fcm/send/aaa', :KEY, :AU);
SELECT t.fails(format('SELECT public.save_push_subscription(%L,%L,%L)', 'https://evil.example/x', :KEY, :AU), 'device pointing at a random website');
SELECT t.fails(format('SELECT public.save_push_subscription(%L,%L,%L)', 'https://evil.example/https://fcm.googleapis.com/', :KEY, :AU), 'real push address hidden in a path');
SELECT t.fails(format('SELECT public.save_push_subscription(%L,%L,%L)', 'https://fcm.googleapis.com.evil.example/x', :KEY, :AU), 'lookalike push address');
SELECT t.fails(format('SELECT public.save_push_subscription(%L,%L,%L)', 'https://x@evil.example/fcm.googleapis.com/', :KEY, :AU), 'address with a login in it');
SELECT t.fails(format('SELECT public.save_push_subscription(%L,%L,%L)', 'http://fcm.googleapis.com/x', :KEY, :AU), 'unencrypted address');
SELECT t.fails('SELECT * FROM public.push_subscriptions', 'reading devices directly');
SELECT t.fails('SELECT * FROM public.push_config', 'reading the sending keys');
SELECT t.fails('SELECT * FROM public.push_setup()', 'asking the server for its private key');
SELECT t.fails('SELECT * FROM public.claim_alerts()', 'claiming everyone''s alerts');
SELECT t.fails('SELECT public.finish_alerts(''{}'', ARRAY[''https://web.push.apple.com/aaa''])', 'removing someone else''s device');
SELECT t.fails('SELECT public.send_game_reminders()', 'triggering reminders');
SELECT t.ok(public.get_push_key() IS NULL, 'no key before the server is set up (app shows "not ready")');
RESET ROLE;
SELECT t.ok((SELECT count(*) FROM public.push_subscriptions WHERE user_id = :A) = 2, 'two devices saved');
SELECT t.ok((SELECT vapid_public FROM public.push_setup('pub1', 'priv1')) = 'pub1', 'server saves its keys once');
SELECT t.ok((SELECT vapid_public FROM public.push_setup('pub2', 'priv2')) = 'pub1', 'a second run can''t replace them');
SET ROLE authenticated; SELECT t.as_user(:B);
SELECT t.ok(public.get_push_key() = 'pub1', 'app can read the public key');
SELECT public.remove_push_subscription('https://web.push.apple.com/aaa');
RESET ROLE; SELECT t.ok((SELECT count(*) FROM public.push_subscriptions WHERE user_id = :A) = 2, 'can''t remove another person''s device');
SET ROLE authenticated;
SELECT public.save_push_subscription('https://web.push.apple.com/aaa', :KEY, :AU);
RESET ROLE; SELECT t.ok((SELECT user_id FROM public.push_subscriptions WHERE endpoint LIKE '%apple.com/aaa') = :B, 'a device follows whoever signs in on it');
SET ROLE authenticated;
SELECT public.save_push_subscription('https://fcm.googleapis.com/fcm/send/b' || i, :KEY, :AU) FROM generate_series(1, 14) i;
RESET ROLE; SELECT t.ok((SELECT count(*) FROM public.push_subscriptions WHERE user_id = :B) = 10, 'capped at 10 devices');
DELETE FROM public.push_subscriptions;
INSERT INTO public.push_subscriptions VALUES ('https://web.push.apple.com/a', :A, :KEY, :AU), ('https://web.push.apple.com/b', :B, :KEY, :AU), ('https://web.push.apple.com/c', :C, :KEY, :AU), ('https://fcm.googleapis.com/c2', :C, :KEY, :AU), ('https://web.push.apple.com/d', :D, :KEY, :AU);

\echo
\echo '== 2. Choices =='
SELECT t.ok((SELECT alerts_off = '{}' AND dnd_start = '22:00' AND dnd_end = '08:00' FROM public.user_settings WHERE user_id = :A), 'new accounts: everything on, quiet hours on');
SET ROLE authenticated; SELECT t.as_user(:C);
UPDATE public.user_settings SET alerts_off = '{roster}' WHERE user_id = :C;
SELECT t.fails(format('UPDATE public.user_settings SET alerts_off = ''{bananas}'' WHERE user_id = %L', :C), 'made-up alert type');
UPDATE public.user_settings SET alerts_off = '{nearby}' WHERE user_id = :A;
RESET ROLE; SELECT t.ok((SELECT alerts_off = '{}' FROM public.user_settings WHERE user_id = :A), 'can''t change someone else''s choices');

\echo
\echo '== 3. Nearby games =='
UPDATE public.user_settings SET home_lat = 44.5631, home_lng = -123.2786 WHERE user_id IN (:B, :C, :D);
UPDATE public.user_settings SET alerts_off = '{nearby}' WHERE user_id = :D;
SELECT id AS dixon FROM public.locations WHERE name = 'Dixon Rec Center' \gset
SET ROLE authenticated; SELECT t.as_user(:A);
INSERT INTO public.games (creator_id, location_id, sport, location_name, location_lat, location_lng, skill_level, note, total_players, spots_needed, game_start_time)
  VALUES (:A, :'dixon', 'Basketball', 'x', 0, 0, 'Any', 'Winners stay', 6, 2, now()) RETURNING id AS g1 \gset
RESET ROLE; SELECT t.later('0');
CREATE TEMP TABLE got AS SELECT * FROM public.claim_alerts(200, t.at(12) + interval '1 minute');
SELECT t.ok((SELECT count(*) FROM got) = 3, 'Ben (1 device) and Cal (2 devices) hear about it');
SELECT t.ok(NOT EXISTS (SELECT 1 FROM got WHERE endpoint LIKE '%/a' OR endpoint LIKE '%/d'), 'not the host, not someone who turned it off');
SELECT t.ok((SELECT bool_and(title = 'Basketball nearby, need 2' AND body = 'Dixon Rec Center · on now · Winners stay' AND url = '/game/' || :'g1') FROM got), 'says what, where, when, and opens the game');
SELECT t.ok((SELECT count(*) FROM public.claim_alerts(200, t.at(12) + interval '2 minutes')) = 0, 'never sent twice');
INSERT INTO public.notifications (recipient_id, type, title, body) SELECT :B, 'nearby_game', 'n' || i, 'b' FROM generate_series(1, 8) i; SELECT t.later('5 minutes');
SELECT t.ok((SELECT count(*) FROM public.claim_alerts(200, t.at(12) + interval '6 minutes')) = 4, 'at most 5 nearby alerts a day');

\echo
\echo '== 4. Your games =='
SET ROLE authenticated; SELECT t.as_user(:B); SELECT public.rsvp_join(:'g1'); SELECT t.as_user(:C); SELECT public.rsvp_join(:'g1'); SELECT t.as_user(:D);
SELECT t.ok((public.rsvp_join(:'g1'))->>'status' = 'waitlisted', 'Dee is on the waitlist'); RESET ROLE;
SELECT t.later('10 minutes'); TRUNCATE got; INSERT INTO got SELECT * FROM public.claim_alerts(200, t.at(12) + interval '11 minutes');
SELECT t.ok((SELECT count(*) FROM got WHERE endpoint LIKE '%/a') = 2, 'host hears about both joins');
SELECT t.ok(NOT EXISTS (SELECT 1 FROM got WHERE endpoint LIKE '%/c%'), 'Cal turned roster updates off');
UPDATE public.user_settings SET alerts_off = '{roster}' WHERE user_id = :D;
SET ROLE authenticated; SELECT t.as_user(:B); SELECT public.rsvp_cancel(:'g1'); RESET ROLE; SELECT t.later('11 hours');
TRUNCATE got; INSERT INTO got SELECT * FROM public.claim_alerts(200, t.at(23) + interval '1 minute');
SELECT t.ok((SELECT count(*) FROM got WHERE endpoint LIKE '%/d' AND title LIKE 'A spot opened%') = 1, 'off the waitlist: gets through at 11 PM, even with roster updates off');
SELECT t.ok(NOT EXISTS (SELECT 1 FROM got WHERE endpoint LIKE '%/a'), 'quiet hours hold back "Ben dropped out"');
UPDATE public.user_settings SET dnd_start = NULL, dnd_end = NULL WHERE user_id = :A;
INSERT INTO public.notifications (recipient_id, type, title, body, created_at) VALUES (:A, 'friend_request', 'r', 'b', t.at(23)), (:B, 'friend_request', 'r', 'b', t.at(23)), (:C, 'game_ended', 'old', 'b', t.at(20));
TRUNCATE got; INSERT INTO got SELECT * FROM public.claim_alerts(200, t.at(23) + interval '1 minute');
SELECT t.ok((SELECT count(*) = 1 AND bool_and(endpoint LIKE '%/a' AND url = '/crew') FROM got), 'quiet hours can be turned off; hours-old alerts are dropped');

\echo
\echo '== 5. Reminders =='
SET ROLE authenticated; SELECT t.as_user(:A);
INSERT INTO public.games (creator_id, location_id, sport, location_name, location_lat, location_lng, skill_level, note, total_players, spots_needed, game_start_time)
  VALUES (:A, :'dixon', 'Volleyball', 'x', 0, 0, 'Any', 'n', 2, 4, now() + interval '3 hours') RETURNING id AS g2 \gset
INSERT INTO public.games (creator_id, location_id, sport, location_name, location_lat, location_lng, skill_level, note, total_players, spots_needed, game_start_time)
  VALUES (:A, :'dixon', 'Soccer', 'x', 0, 0, 'Any', 'n', 2, 4, now() + interval '40 minutes') RETURNING id AS g3 \gset
SELECT t.as_user(:C); SELECT public.rsvp_join(:'g2'); RESET ROLE; DELETE FROM public.notifications;
SELECT t.ok(public.send_game_reminders(now() + interval '2 hours') = 0, 'nothing an hour before');
SELECT t.ok(public.send_game_reminders(now() + interval '151 minutes') = 2, '30 minutes before: host and Cal');
SELECT t.ok((SELECT bool_and(title = 'Volleyball in 29 min' AND body LIKE 'Dixon Rec Center at %') FROM public.notifications), 'reminder text');
SELECT t.ok(public.send_game_reminders(now() + interval '152 minutes') = 0, 'only once');
SELECT t.ok(public.send_game_reminders(now() + interval '15 minutes') = 0, 'no reminder for a game posted 40 minutes ahead');
UPDATE public.notifications SET push_state = 'sent';
SELECT count(public.tick_game_lifecycle(now() + interval '3 hours 1 minute')) AS ticked \gset
SELECT t.later('30 minutes'); TRUNCATE got; INSERT INTO got SELECT * FROM public.claim_alerts(200, t.at(12) + interval '31 minutes');
SELECT t.ok(NOT EXISTS (SELECT 1 FROM got WHERE url = '/game/' || :'g2' AND title LIKE '%Game time%'), 'no second buzz at start after a reminder');
SELECT t.ok(EXISTS (SELECT 1 FROM got WHERE url = '/game/' || :'g3'), 'but a last-minute game still says it started');

\echo
\echo '== 6. Direct messages =='
DELETE FROM public.notifications;
SET ROLE authenticated; SELECT t.as_user(:A);
SELECT count(public.send_message(:B, 'yo ' || i)) AS sent FROM generate_series(1, 5) i \gset
SELECT t.as_user(:B); SELECT t.ok((SELECT count(*) FROM public.get_inbox(50)) = 0, 'messages stay out of the Inbox');
SELECT t.ok((SELECT count(*) FROM public.notifications WHERE NOT is_read) = 0, 'and don''t raise the bell count'); RESET ROLE;
SELECT t.later('40 minutes'); TRUNCATE got; INSERT INTO got SELECT * FROM public.claim_alerts(200, t.at(12) + interval '41 minutes');
SELECT t.ok((SELECT count(*) = 1 AND bool_and(title = 'Ana' AND body = 'yo 5' AND url = '/chat/' || :A) FROM got), 'five quick texts → one alert with the latest, opens the chat');
SET ROLE authenticated; SELECT t.as_user(:A); SELECT count(public.send_message(:B, 'again')) AS sent \gset
SELECT t.as_user(:B); SELECT count(public.mark_messages_read(:A)) AS read \gset
RESET ROLE; SELECT t.later('45 minutes');
SELECT t.ok((SELECT count(*) FROM public.claim_alerts(200, t.at(12) + interval '46 minutes')) = 0, 'already read it → no alert');

\echo
\echo '== 7. Cleanup after sending =='
INSERT INTO public.notifications (id, recipient_id, type, title, body, push_state) VALUES ('eeeeeeee-0000-0000-0000-000000000001', :C, 'game_ended', 'x', 'y', 'sent');
SELECT public.finish_alerts(ARRAY['eeeeeeee-0000-0000-0000-000000000001']::uuid[], ARRAY['https://fcm.googleapis.com/c2']);
SELECT t.ok((SELECT push_state = 'failed' FROM public.notifications WHERE id = 'eeeeeeee-0000-0000-0000-000000000001') AND (SELECT count(*) FROM public.push_subscriptions WHERE user_id = :C) = 1, 'failed alert noted, dead device forgotten');

\echo
\echo '== 8. Delete my account =='
SET ROLE anon; SELECT t.fails('SELECT public.delete_my_account()', 'signed-out person deleting'); RESET ROLE;
UPDATE public.games SET status = 'ended';
SET ROLE authenticated; SELECT t.as_user(:A);
INSERT INTO public.games (creator_id, location_id, sport, location_name, location_lat, location_lng, skill_level, note, total_players, spots_needed, game_start_time)
  VALUES (:A, :'dixon', 'Tennis', 'x', 0, 0, 'Any', 'n', 1, 1, now() + interval '5 hours') RETURNING id AS g4 \gset
SELECT t.as_user(:C); SELECT public.rsvp_join(:'g4'); SELECT t.as_user(:D); SELECT public.rsvp_join(:'g4');
RESET ROLE; DELETE FROM public.notifications;
SET ROLE authenticated; SELECT t.as_user(:C); SELECT public.delete_my_account(); RESET ROLE;
SELECT t.ok(NOT EXISTS (SELECT 1 FROM auth.users WHERE id = :C) AND NOT EXISTS (SELECT 1 FROM public.users WHERE id = :C) AND NOT EXISTS (SELECT 1 FROM public.push_subscriptions WHERE user_id = :C), 'account, profile and devices gone');
SELECT t.ok((SELECT status = 'confirmed' FROM public.rsvps WHERE game_id = :'g4' AND user_id = :D), 'waitlisted player gets the spot');
SET ROLE authenticated; SELECT t.as_user(:A); SELECT public.delete_my_account(); RESET ROLE;
SELECT t.ok(NOT EXISTS (SELECT 1 FROM public.games WHERE creator_id = :A) AND NOT EXISTS (SELECT 1 FROM public.messages WHERE sender_id = :A OR recipient_id = :A), 'games and messages gone');
SELECT t.ok(EXISTS (SELECT 1 FROM public.notifications WHERE recipient_id = :D AND title = 'Game cancelled'), 'players are told the game is off');
SELECT t.ok(EXISTS (SELECT 1 FROM public.users WHERE id = :B), 'nobody else is touched');
