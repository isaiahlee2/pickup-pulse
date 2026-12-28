-- ============================================================
-- PICKUP PULSE — v5: phone notifications, alert choices, account deletion
-- Run AFTER 05. Safe to run more than once.
--
--  • Notifications work while the site is closed (web push, free, no Apple account)
--  • Everyone picks which alerts they want; quiet hours are on by default
--  • New alerts: "starts in 30 min", "a spot opened up", new direct message
--  • Delete my account
--  • Turns on the every-minute jobs (games go live/end on their own, alerts go out)
--
-- Nothing in here is a secret you have to copy. The sending keys are made on the
-- server the first time it runs and never leave it.
-- ============================================================

-- ---------- 1. New alert types ----------
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'game_reminder';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'spot_opened';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'new_message';

-- ---------- 2. Each person's choices ----------
-- alerts_off lists what someone turned off, so anything we add later starts on.
-- Texts can be added later as a second list (alerts_text) without touching this one.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = 'user_settings' AND column_name = 'alerts_off') THEN
    ALTER TABLE public.user_settings ADD COLUMN alerts_off TEXT[] NOT NULL DEFAULT '{}'
      CONSTRAINT alerts_off_known CHECK (alerts_off <@ ARRAY['nearby','reminder','cancelled','spot','roster','still_going','invite','message','crew']);
    -- Carry over what people already switched off
    UPDATE public.user_settings SET alerts_off =
        (CASE WHEN notify_nearby_games THEN '{}'::text[] ELSE ARRAY['nearby'] END)
     || (CASE WHEN notify_friends      THEN '{}'::text[] ELSE ARRAY['invite','crew'] END)
     || (CASE WHEN notify_still_going  THEN '{}'::text[] ELSE ARRAY['still_going'] END);
    -- Quiet hours: 10 PM to 8 AM unless someone changes it
    ALTER TABLE public.user_settings ALTER COLUMN dnd_start SET DEFAULT '22:00', ALTER COLUMN dnd_end SET DEFAULT '08:00';
    UPDATE public.user_settings SET dnd_start = '22:00', dnd_end = '08:00' WHERE dnd_start IS NULL AND dnd_end IS NULL;
  END IF;
END $$;
GRANT UPDATE (alerts_off) ON public.user_settings TO authenticated;

-- ---------- 3. Devices that said yes to notifications ----------
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
    endpoint    TEXT PRIMARY KEY CHECK (char_length(endpoint) <= 1000),
    user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    p256dh      TEXT NOT NULL CHECK (char_length(p256dh) BETWEEN 40 AND 200),
    auth        TEXT NOT NULL CHECK (char_length(auth) BETWEEN 10 AND 100),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON public.push_subscriptions (user_id);

-- One row: the server's own sending keys. The app can only ever see the public one.
CREATE TABLE IF NOT EXISTS public.push_config (
    id             BOOLEAN PRIMARY KEY DEFAULT true CHECK (id),
    vapid_public   TEXT,
    vapid_private  TEXT,
    cron_secret    TEXT NOT NULL DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
INSERT INTO public.push_config DEFAULT VALUES ON CONFLICT DO NOTHING;

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;   -- no policies: only the functions below touch these
ALTER TABLE public.push_config        ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_subscriptions, public.push_config FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.push_subscriptions, public.push_config TO service_role;

CREATE OR REPLACE FUNCTION public.get_push_key() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT vapid_public FROM public.push_config $$;

CREATE OR REPLACE FUNCTION public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid UUID := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in.' USING ERRCODE = '28000'; END IF;
  -- Our server will send requests to this address, so only accept the real browser push services
  IF p_endpoint IS NULL OR p_endpoint !~ '^https://(([a-z0-9-]+\.)*(googleapis\.com|google\.com)|[a-z0-9-]+\.push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com)/' THEN
    RAISE EXCEPTION 'This browser''s notifications aren''t supported.' USING ERRCODE = 'P0001';
  END IF;
  -- A device belongs to whoever is signed in on it now
  INSERT INTO public.push_subscriptions (endpoint, user_id, p256dh, auth) VALUES (p_endpoint, uid, p_p256dh, p_auth)
  ON CONFLICT (endpoint) DO UPDATE SET user_id = uid, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, updated_at = now();
  DELETE FROM public.push_subscriptions WHERE user_id = uid AND endpoint NOT IN
    (SELECT endpoint FROM public.push_subscriptions WHERE user_id = uid ORDER BY updated_at DESC, endpoint = p_endpoint DESC LIMIT 10);
END $$;

CREATE OR REPLACE FUNCTION public.remove_push_subscription(p_endpoint text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  DELETE FROM public.push_subscriptions WHERE endpoint = p_endpoint AND user_id = auth.uid();
$$;

-- ---------- 4. The alerts themselves ----------
-- Nearby games: same as before, but reads the new choices
CREATE OR REPLACE FUNCTION public.games_after_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.users SET total_games_posted = total_games_posted + 1 WHERE id = NEW.creator_id;

  INSERT INTO public.notifications (recipient_id, sender_id, type, game_id, title, body, data)
  SELECT u.id, NEW.creator_id, 'nearby_game', NEW.id,
         NEW.sport || ' nearby, need ' || NEW.spots_needed,
         NEW.location_name || ' · '
           || CASE WHEN NEW.status = 'live' THEN 'on now'
                   ELSE to_char(NEW.game_start_time AT TIME ZONE (public.settings()).local_timezone, 'Dy FMHH12:MI AM') END
           || CASE WHEN btrim(COALESCE(NEW.note, '')) = '' THEN '' ELSE ' · ' || left(NEW.note, 90) END,
         jsonb_build_object('distance_km',
            round((public.haversine_m(us.home_lat, us.home_lng, NEW.location_lat, NEW.location_lng) / 1000)::numeric, 1))
    FROM public.users u
    JOIN public.user_settings us ON us.user_id = u.id
   WHERE u.id <> NEW.creator_id
     AND NOT ('nearby' = ANY (us.alerts_off))
     AND us.home_lat IS NOT NULL
     AND (cardinality(u.preferred_sports) = 0 OR NEW.sport = ANY (u.preferred_sports))
     AND public.haversine_m(us.home_lat, us.home_lng, NEW.location_lat, NEW.location_lng) <= us.notify_radius_km * 1000
     AND NOT EXISTS (SELECT 1 FROM public.friendships f      -- never notify someone you've blocked / who blocked you
                      WHERE f.status = 'blocked'
                        AND LEAST(f.requester_id, f.addressee_id) = LEAST(u.id, NEW.creator_id)
                        AND GREATEST(f.requester_id, f.addressee_id) = GREATEST(u.id, NEW.creator_id));
  RETURN NEW;
END $$;

-- "You're off the waitlist" gets its own type, so it can be switched on while "someone joined" is off
CREATE OR REPLACE FUNCTION public.notifications_before_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.type = 'rsvp_update' AND NEW.sender_id IS NULL
     AND NEW.recipient_id IS DISTINCT FROM (SELECT creator_id FROM public.games WHERE id = NEW.game_id) THEN
    NEW.type := 'spot_opened';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_notifications_before_insert ON public.notifications;
CREATE TRIGGER trg_notifications_before_insert BEFORE INSERT ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.notifications_before_insert();

-- A direct message queues an alert. It never shows in the Inbox (Crew has its own unread count),
-- and only one waits at a time per sender, so ten quick texts don't buzz ten times.
CREATE OR REPLACE FUNCTION public.messages_after_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.notifications WHERE recipient_id = NEW.recipient_id AND sender_id = NEW.sender_id
     AND type = 'new_message' AND (push_state = 'pending' OR created_at < now() - interval '1 day');
  INSERT INTO public.notifications (recipient_id, sender_id, type, title, body, is_read)
  SELECT NEW.recipient_id, NEW.sender_id, 'new_message', u.display_name, left(NEW.body, 140), true
    FROM public.users u WHERE u.id = NEW.sender_id;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_messages_after_insert ON public.messages;
CREATE TRIGGER trg_messages_after_insert AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.messages_after_insert();

CREATE OR REPLACE FUNCTION public.get_inbox(p_limit int DEFAULT 50)
RETURNS TABLE (id uuid, type public.notification_type, title text, body text, game_id uuid,
               game_status public.game_status, sender_id uuid, sender_name text, is_read boolean, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT n.id, n.type, n.title, n.body, n.game_id, g.status, n.sender_id, s.display_name, n.is_read, n.created_at
    FROM public.notifications n
    LEFT JOIN public.games g ON g.id = n.game_id
    LEFT JOIN public.users s ON s.id = n.sender_id
   WHERE n.recipient_id = auth.uid() AND n.type::text <> 'new_message'
   ORDER BY n.created_at DESC
   LIMIT LEAST(GREATEST(p_limit, 1), 100);
$$;

-- "Starts in 30 min" for the host and everyone who's in. Only for games planned at least an hour
-- ahead; otherwise people just joined and don't need reminding.
ALTER TABLE public.games ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMPTZ;
CREATE OR REPLACE FUNCTION public.send_game_reminders(p_now timestamptz DEFAULT now()) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n INTEGER;
BEGIN
  WITH due AS (
    UPDATE public.games g SET reminder_sent_at = p_now
     WHERE g.status = 'upcoming' AND g.reminder_sent_at IS NULL
       AND g.game_start_time > p_now AND g.game_start_time <= p_now + interval '30 minutes'
       AND g.game_start_time - g.created_at >= interval '1 hour'
    RETURNING g.id, g.creator_id, g.sport, g.location_name, g.game_start_time),
  who AS (
    SELECT d.*, d.creator_id AS uid FROM due d
    UNION ALL
    SELECT d.*, r.user_id FROM due d JOIN public.rsvps r ON r.game_id = d.id AND r.status = 'confirmed')
  INSERT INTO public.notifications (recipient_id, type, game_id, title, body)
  SELECT w.uid, 'game_reminder', w.id,
         w.sport || ' in ' || GREATEST(1, round(extract(epoch FROM w.game_start_time - p_now) / 60))::int || ' min',
         w.location_name || ' at ' || to_char(w.game_start_time AT TIME ZONE (public.settings()).local_timezone, 'FMHH12:MI AM')
    FROM who w;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

-- ---------- 5. The send queue (the send-push function calls these every minute) ----------
DROP FUNCTION IF EXISTS public.claim_push_batch(int, timestamptz);   -- old app-store version, never used live
DROP FUNCTION IF EXISTS public.clear_push_tokens(text[]);

CREATE OR REPLACE FUNCTION public.alert_key(t public.notification_type) RETURNS text
LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT CASE t::text
    WHEN 'nearby_game'      THEN 'nearby'
    WHEN 'game_reminder'    THEN 'reminder'
    WHEN 'game_starting'    THEN 'reminder'
    WHEN 'game_ended'       THEN 'cancelled'
    WHEN 'spot_opened'      THEN 'spot'
    WHEN 'still_going_ping' THEN 'still_going'
    WHEN 'friend_invite'    THEN 'invite'
    WHEN 'new_message'      THEN 'message'
    WHEN 'friend_request'   THEN 'crew'
    WHEN 'friend_accepted'  THEN 'crew'
    ELSE 'roster' END;
$$;

CREATE OR REPLACE FUNCTION public.claim_alerts(p_limit int DEFAULT 200, p_now timestamptz DEFAULT now())
RETURNS TABLE (notification_id uuid, endpoint text, p256dh text, auth text, title text, body text, url text, tag text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  s public.app_settings := public.settings();
  local_t time := (p_now AT TIME ZONE s.local_timezone)::time;
  nearby_per_day CONSTANT int := 5;   -- a busy night shouldn't bury anyone's phone
BEGIN
  RETURN QUERY
  WITH batch AS (
    SELECT n.id FROM public.notifications n
     WHERE n.push_state = 'pending' AND n.created_at <= p_now
     ORDER BY n.created_at LIMIT p_limit FOR UPDATE SKIP LOCKED),   -- two overlapping runs never double-send
  picked AS (
    SELECT n.*, public.alert_key(n.type) AS k,
           row_number() OVER (PARTITION BY n.recipient_id, n.type ORDER BY n.created_at) AS nth
      FROM public.notifications n JOIN batch ON batch.id = n.id),
  decided AS (
    SELECT p.*, (
        p.created_at > p_now - interval '1 hour'                    -- late alerts are noise
        AND EXISTS (SELECT 1 FROM public.push_subscriptions ps WHERE ps.user_id = p.recipient_id)
        AND us.user_id IS NOT NULL
        AND NOT (p.k = ANY (us.alerts_off))
        -- Quiet hours never hold back something about a game you're already in
        AND (p.k IN ('reminder','cancelled','spot','still_going')
             OR us.dnd_start IS NULL OR us.dnd_end IS NULL
             OR NOT CASE WHEN us.dnd_start <= us.dnd_end
                         THEN local_t >= us.dnd_start AND local_t < us.dnd_end
                         ELSE local_t >= us.dnd_start OR local_t < us.dnd_end END)
        AND (p.k <> 'nearby' OR p.nth + (SELECT count(*) FROM public.notifications x
               WHERE x.recipient_id = p.recipient_id AND x.type = 'nearby_game' AND x.push_state = 'sent'
                 AND x.created_at > p_now - interval '24 hours') <= nearby_per_day)
        -- Already had the 30-minute reminder → don't buzz again at start time
        AND NOT (p.type = 'game_starting' AND EXISTS (SELECT 1 FROM public.games g WHERE g.id = p.game_id AND g.reminder_sent_at IS NOT NULL))
        -- Already opened the chat → no need
        AND (p.type::text <> 'new_message' OR EXISTS (SELECT 1 FROM public.messages m
               WHERE m.recipient_id = p.recipient_id AND m.sender_id = p.sender_id AND m.read_at IS NULL))
      ) IS TRUE AS send
      FROM picked p LEFT JOIN public.user_settings us ON us.user_id = p.recipient_id),
  marked AS (
    UPDATE public.notifications n SET push_state = CASE WHEN d.send THEN 'sent' ELSE 'skipped' END
      FROM decided d WHERE n.id = d.id RETURNING n.id)
  SELECT d.id, ps.endpoint, ps.p256dh, ps.auth, d.title, d.body,
         CASE WHEN d.type::text = 'new_message' THEN '/chat/' || d.sender_id
              WHEN d.k = 'still_going' THEN '/'
              WHEN d.game_id IS NOT NULL THEN '/game/' || d.game_id
              WHEN d.k = 'crew' THEN '/crew' ELSE '/inbox' END,
         CASE WHEN d.type::text = 'new_message' THEN 'chat-' || d.sender_id
              WHEN d.k IN ('roster','still_going','reminder') THEN d.k || '-' || d.game_id
              ELSE d.id::text END
    FROM decided d
    JOIN marked ON marked.id = d.id
    JOIN public.push_subscriptions ps ON ps.user_id = d.recipient_id
   WHERE d.send;
END $$;

-- After sending: note failures, forget devices that uninstalled or said no
CREATE OR REPLACE FUNCTION public.finish_alerts(p_failed uuid[], p_dead text[]) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.notifications SET push_state = 'failed' WHERE id = ANY (p_failed);
  DELETE FROM public.push_subscriptions WHERE endpoint = ANY (p_dead);
$$;

-- The function makes its own keys on first run; whoever gets here first wins
CREATE OR REPLACE FUNCTION public.push_setup(p_public text DEFAULT NULL, p_private text DEFAULT NULL)
RETURNS TABLE (vapid_public text, vapid_private text, cron_secret text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_public IS NOT NULL AND p_private IS NOT NULL THEN
    UPDATE public.push_config c SET vapid_public = p_public, vapid_private = p_private WHERE c.vapid_public IS NULL;
  END IF;
  RETURN QUERY SELECT c.vapid_public, c.vapid_private, c.cron_secret FROM public.push_config c;
END $$;

-- ---------- 6. Delete my account ----------
CREATE OR REPLACE FUNCTION public.delete_my_account() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid UUID := auth.uid(); gid UUID;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not signed in.' USING ERRCODE = '28000'; END IF;
  -- Give up spots first, so waitlisted players move up and hosts hear about it
  FOR gid IN SELECT r.game_id FROM public.rsvps r JOIN public.games g ON g.id = r.game_id
              WHERE r.user_id = uid AND r.status IN ('confirmed','waitlisted') AND g.status IN ('upcoming','live','check') LOOP
    PERFORM public.rsvp_cancel(gid);
  END LOOP;
  -- Tell players about games that are going away with this account
  INSERT INTO public.notifications (recipient_id, type, title, body)
  SELECT r.user_id, 'game_ended', 'Game cancelled', g.sport || ' at ' || g.location_name || ' was called off.'
    FROM public.games g JOIN public.rsvps r ON r.game_id = g.id AND r.status IN ('confirmed','waitlisted')
   WHERE g.creator_id = uid AND g.status IN ('upcoming','live','check');
  DELETE FROM auth.users WHERE id = uid;   -- everything else (profile, games, check-ins, messages, devices) goes with it
END $$;

-- ---------- 7. Permissions (Supabase opens new functions to everyone by default; undo that) ----------
REVOKE ALL ON FUNCTION
  public.get_push_key(), public.save_push_subscription(text, text, text), public.remove_push_subscription(text),
  public.notifications_before_insert(), public.messages_after_insert(), public.send_game_reminders(timestamptz),
  public.alert_key(public.notification_type), public.claim_alerts(int, timestamptz), public.finish_alerts(uuid[], text[]),
  public.push_setup(text, text), public.delete_my_account(), public.get_inbox(int)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.get_push_key(), public.save_push_subscription(text, text, text), public.remove_push_subscription(text),
  public.delete_my_account(), public.get_inbox(int)
TO authenticated;
GRANT EXECUTE ON FUNCTION
  public.claim_alerts(int, timestamptz), public.finish_alerts(uuid[], text[]), public.push_setup(text, text),
  public.send_game_reminders(timestamptz), public.get_inbox(int)
TO service_role;

-- Alerts that piled up before notifications existed: don't blast them all out on day one
UPDATE public.notifications SET push_state = 'skipped'
 WHERE push_state = 'pending' AND NOT EXISTS (SELECT 1 FROM public.push_subscriptions);

-- ---------- 8. The every-minute jobs (skipped where the scheduler isn't available, like local tests) ----------
DO $do$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron')
     OR NOT EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_net') THEN
    RAISE NOTICE 'No scheduler here, skipping jobs.';
    RETURN;
  END IF;
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  CREATE EXTENSION IF NOT EXISTS pg_net;
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname LIKE 'pp-%';
  PERFORM cron.schedule('pp-lifecycle', '* * * * *', 'SELECT public.tick_game_lifecycle()');
  PERFORM cron.schedule('pp-reminders', '* * * * *', 'SELECT public.send_game_reminders()');
  PERFORM cron.schedule('pp-activity-stats', '0 11 * * *', 'SELECT public.refresh_activity_stats()');
  PERFORM cron.schedule('pp-send-push', '* * * * *', $job$
    SELECT net.http_post(
      url     := 'https://xriftbjuxhmovdafheot.supabase.co/functions/v1/send-push',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', c.cron_secret),
      body    := '{}'::jsonb)
      FROM public.push_config c
     WHERE c.vapid_public IS NULL OR EXISTS (SELECT 1 FROM public.notifications WHERE push_state = 'pending')
  $job$);
END $do$;
