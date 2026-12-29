-- ============================================================
-- PICKUP PULSE — v6 tests (profile photos)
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
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA t TO authenticated, anon;

INSERT INTO auth.users (id, email, raw_user_meta_data) SELECT ('dddddddd-0000-0000-0000-00000000000' || n)::uuid, NULL,
  jsonb_build_object('adult_confirmed', true, 'full_name', nm) FROM (VALUES (1,'Ana'),(2,'Ben'),(3,'Cal'),(4,'Dee'),(5,'Eli')) v(n,nm);
\set A '''dddddddd-0000-0000-0000-000000000001'''
\set B '''dddddddd-0000-0000-0000-000000000002'''
\set C '''dddddddd-0000-0000-0000-000000000003'''
\set D '''dddddddd-0000-0000-0000-000000000004'''

INSERT INTO public.friendships (requester_id, addressee_id, status) VALUES (:A, :B, 'accepted');

\echo
\echo '== 1. Files: only your own =='
SELECT t.ok((SELECT public AND file_size_limit = 204800 AND allowed_mime_types = ARRAY['image/jpeg'] FROM storage.buckets WHERE id = 'avatars'), 'photo space: small JPEGs only');
SET ROLE authenticated; SELECT t.as_user(:B); INSERT INTO storage.objects (bucket_id, name) VALUES ('avatars', :B || '.jpg');
SELECT t.as_user(:A); INSERT INTO storage.objects (bucket_id, name) VALUES ('avatars', :A || '.jpg');
SELECT t.ok((SELECT count(*) FROM storage.objects) = 1, 'you can add yours, and only see yours');
SELECT t.fails(format('INSERT INTO storage.objects (bucket_id, name) VALUES (''avatars'', %L)', :C || '.jpg'), 'uploading as someone else');
SELECT t.fails(format('INSERT INTO storage.objects (bucket_id, name) VALUES (''avatars'', %L)', :A || '/more.jpg'), 'extra files');
SELECT t.fails(format('INSERT INTO storage.objects (bucket_id, name) VALUES (''avatars'', %L)', :A || '.jpg.html'), 'other file types by name');
SELECT t.fails(format('UPDATE storage.objects SET name = %L WHERE name = %L', :C || '.jpg', :A || '.jpg'), 'renaming yours to someone else''s');
UPDATE storage.objects SET version = 2; DELETE FROM storage.objects WHERE name = :B || '.jpg';
RESET ROLE;
SELECT t.ok((SELECT version = 2 FROM storage.objects WHERE name = :A || '.jpg'), 'you can replace yours');
SELECT t.ok((SELECT version = 1 FROM storage.objects WHERE name = :B || '.jpg'), 'you can''t replace or delete anyone else''s');
SET ROLE anon; SELECT t.fails(format('INSERT INTO storage.objects (bucket_id, name) VALUES (''avatars'', %L)', :C || '.jpg'), 'signed-out upload'); RESET ROLE;

\echo
\echo '== 2. Version number on your profile =='
SET ROLE authenticated; SELECT t.as_user(:A);
UPDATE public.users SET avatar_url = '1798600000000' WHERE id = :A;
SELECT t.fails(format('UPDATE public.users SET avatar_url = %L WHERE id = %L', 'https://evil.example/track.gif', :A), 'pointing your photo at another website');
SELECT t.fails(format('UPDATE public.users SET avatar_url = %L WHERE id = %L', '1&x=/../', :A), 'sneaking extra text in');
UPDATE public.users SET avatar_url = '1' WHERE id = :B;
SELECT t.ok((SELECT avatar_url IS NULL FROM public.users WHERE id = :B), 'can''t change someone else''s');

\echo
\echo '== 3. Everyone sees it =='
SELECT id AS dixon FROM public.locations WHERE name ILIKE 'Dixon%' LIMIT 1 \gset
INSERT INTO public.games (creator_id, location_id, sport, location_name, location_lat, location_lng, skill_level, note, total_players, spots_needed, game_start_time)
  VALUES (:A, :'dixon', 'Tennis', 'x', 0, 0, 'Any', 'n', 1, 2, now() + interval '5 hours') RETURNING id AS g \gset
SELECT t.as_user(:B); SELECT status FROM public.rsvp_join(:'g') AS status \gset
SELECT t.ok((SELECT avatar_url = '1798600000000' AND relation = 'friends' AND display_name = 'Ana' FROM public.get_profile(:A)), 'on the profile');
SELECT t.ok((SELECT count(*) = 2 AND bool_or(role = 'host' AND avatar_url = '1798600000000') AND bool_or(role = 'confirmed' AND avatar_url IS NULL) FROM public.get_game_players(:'g')), 'in who''s coming');
SELECT t.ok((SELECT avatar_url = '1798600000000' FROM public.get_crew()), 'in your crew');
SELECT t.as_user(:A); UPDATE public.users SET avatar_url = NULL WHERE id = :A;
SELECT t.ok((SELECT avatar_url IS NULL FROM public.get_profile(:A)), 'and gone when you remove it'); RESET ROLE;
SET ROLE anon; SELECT t.fails(format('SELECT * FROM public.get_profile(%L)', :A), 'signed-out person reading profiles');
SELECT t.fails(format('SELECT * FROM public.get_game_players(%L)', :'g'), 'signed-out person reading players'); RESET ROLE;
