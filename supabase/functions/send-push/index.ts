// ============================================================
// send-push — the only Edge Function Pickup Pulse needs.
// The database calls it every minute when alerts are waiting. It:
//   1. makes its own sending keys the first time it runs (kept in push_config, never shown to anyone)
//   2. claims waiting alerts (the database has already applied each person's choices and quiet hours)
//   3. encrypts each one for the device it's going to, and sends it
//   4. forgets devices that uninstalled or turned notifications off
//
// Setup: Supabase dashboard → Edge Functions → Deploy a new function → name it exactly "send-push",
// paste this in, deploy, then turn OFF "Verify JWT" in its settings (it checks its own password below).
// No secrets to fill in.
// ============================================================
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

type Alert = {
  notification_id: string; endpoint: string; p256dh: string; auth: string;
  title: string; body: string; url: string; tag: string;
};
type Setup = { vapid_public: string | null; vapid_private: string | null; cron_secret: string };

const SUBJECT = "https://pickuppulse.app";
const AT_ONCE = 20;

Deno.serve(async (req) => {
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const read = async (args = {}) => {
    const { data, error } = await sb.rpc("push_setup", args);
    if (error) throw new Error(error.message);
    return (data as Setup[])[0];
  };

  let setup = await read();
  if (!setup || req.headers.get("x-cron-secret") !== setup.cron_secret) {
    return new Response("unauthorized", { status: 401 });
  }
  if (!setup.vapid_public || !setup.vapid_private) {
    const keys = webpush.generateVAPIDKeys();
    setup = await read({ p_public: keys.publicKey, p_private: keys.privateKey });
  }
  const vapidDetails = { subject: SUBJECT, publicKey: setup.vapid_public!, privateKey: setup.vapid_private! };

  const { data, error } = await sb.rpc("claim_alerts", { p_limit: 200 });
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const alerts = (data ?? []) as Alert[];
  const delivered = new Set<string>();
  const missed = new Set<string>();
  const dead = new Set<string>();

  async function send(a: Alert) {
    try {
      const { endpoint, method, headers, body } = webpush.generateRequestDetails(
        { endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } },
        JSON.stringify({ title: a.title, body: a.body, url: a.url, tag: a.tag }),
        { vapidDetails, TTL: 1800, urgency: "high", contentEncoding: "aes128gcm" },
      );
      const res = await fetch(endpoint, {
        method, headers: headers as Record<string, string>, body, redirect: "error", signal: AbortSignal.timeout(10_000),
      });
      await res.body?.cancel();
      if (res.ok) return void delivered.add(a.notification_id);
      if (res.status === 404 || res.status === 410) dead.add(a.endpoint);
      else console.error("push refused", res.status, new URL(a.endpoint).host);
      missed.add(a.notification_id);
    } catch (e) {
      console.error("push failed", (e as Error).message);
      missed.add(a.notification_id);
    }
  }
  for (let i = 0; i < alerts.length; i += AT_ONCE) await Promise.all(alerts.slice(i, i + AT_ONCE).map(send));

  // Someone with two devices got it if either one worked
  const failed = [...missed].filter((id) => !delivered.has(id));
  if (failed.length || dead.size) await sb.rpc("finish_alerts", { p_failed: failed, p_dead: [...dead] });
  return Response.json({ delivered: delivered.size, failed: failed.length, forgotten_devices: dead.size });
});
