-- ============================================================
-- PICKUP PULSE — v6: profile photos
-- Run AFTER 06. Safe to run more than once.
--
-- One small square photo per person, stored as <user id>.jpg. The app shrinks it before
-- uploading, which also strips anything hidden in the file, like where it was taken.
-- users.avatar_url holds only a version number (changes with each new photo, so browsers don't
-- show the old one). It can't hold a web address, so nobody can point it at another site.
--
-- To take down someone's photo: Storage → avatars → delete the file, then set their avatar_url to NULL.
-- ============================================================

-- ---------- 1. Where the files go ----------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avatars', 'avatars', true, 204800, ARRAY['image/jpeg'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 204800, allowed_mime_types = ARRAY['image/jpeg'];

-- You can only touch the one file named after you
DROP POLICY IF EXISTS "own photo: see" ON storage.objects;
DROP POLICY IF EXISTS "own photo: add" ON storage.objects;
DROP POLICY IF EXISTS "own photo: replace" ON storage.objects;
DROP POLICY IF EXISTS "own photo: remove" ON storage.objects;
CREATE POLICY "own photo: see" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'avatars' AND name = (SELECT auth.uid())::text || '.jpg');
CREATE POLICY "own photo: add" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'avatars' AND name = (SELECT auth.uid())::text || '.jpg');
CREATE POLICY "own photo: replace" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND name = (SELECT auth.uid())::text || '.jpg')
  WITH CHECK (bucket_id = 'avatars' AND name = (SELECT auth.uid())::text || '.jpg');
CREATE POLICY "own photo: remove" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND name = (SELECT auth.uid())::text || '.jpg');

-- ---------- 2. Version number only ----------
UPDATE public.users SET avatar_url = NULL WHERE avatar_url !~ '^[0-9]{1,15}$';
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS avatar_is_version;
ALTER TABLE public.users ADD CONSTRAINT avatar_is_version CHECK (avatar_url ~ '^[0-9]{1,15}$');

-- ---------- 3. Send it along with players and profiles (get_crew already does) ----------
DROP FUNCTION IF EXISTS public.get_game_players(uuid);
CREATE FUNCTION public.get_game_players(p_game_id uuid)
RETURNS TABLE (user_id uuid, display_name text, username text, role text,
               eta_at timestamptz, arrived boolean, joined_at timestamptz, avatar_url text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT x.user_id, x.display_name, x.username, x.role, x.eta_at, x.arrived, x.joined_at, x.avatar_url
    FROM (
      SELECT g.creator_id AS user_id, u.display_name, u.username, 'host'::text AS role, NULL::timestamptz AS eta_at,
             EXISTS (SELECT 1 FROM public.checkins c
                      WHERE c.game_id = g.id AND c.user_id = g.creator_id AND c.is_verified) AS arrived,
             g.created_at AS joined_at, u.avatar_url
        FROM public.games g JOIN public.users u ON u.id = g.creator_id
       WHERE g.id = p_game_id
      UNION ALL
      SELECT r.user_id, u.display_name, u.username, r.status::text, r.eta_at,
             r.arrived_at IS NOT NULL, r.created_at, u.avatar_url
        FROM public.rsvps r JOIN public.users u ON u.id = r.user_id
       WHERE r.game_id = p_game_id AND r.status IN ('confirmed','waitlisted')
    ) x
   ORDER BY (x.role = 'host') DESC, (x.role = 'waitlisted'), x.joined_at;
$$;

DROP FUNCTION IF EXISTS public.get_profile(uuid);
CREATE FUNCTION public.get_profile(p_user_id uuid)
RETURNS TABLE (user_id uuid, username text, display_name text, preferred_sports text[],
               member_since timestamptz, games_posted int, verified_checkins int, games_joined int, relation text, avatar_url text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.id, u.username, u.display_name, u.preferred_sports, u.created_at,
         u.total_games_posted, u.total_checkins, u.total_rsvps,
         CASE WHEN u.id = auth.uid() THEN 'me'
              ELSE COALESCE((
                SELECT CASE WHEN f.status = 'accepted' THEN 'friends'
                            WHEN f.status = 'blocked' AND f.requester_id = auth.uid() THEN 'blocked'
                            WHEN f.status = 'blocked' THEN 'none'          -- never reveal that they blocked you
                            WHEN f.requester_id = auth.uid() THEN 'requested'
                            ELSE 'incoming' END
                  FROM public.friendships f
                 WHERE LEAST(f.requester_id, f.addressee_id) = LEAST(u.id, auth.uid())
                   AND GREATEST(f.requester_id, f.addressee_id) = GREATEST(u.id, auth.uid())), 'none') END,
         u.avatar_url
    FROM public.users u
   WHERE u.id = p_user_id;
$$;

REVOKE ALL ON FUNCTION public.get_game_players(uuid), public.get_profile(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_game_players(uuid), public.get_profile(uuid) TO authenticated, service_role;
