import { Platform } from 'react-native';

import { supabase } from './supabase';

/**
 * Notifications in the browser.
 *  on          this device is getting them
 *  off         ready, just needs a yes
 *  blocked     they said no; only their browser settings can undo it
 *  install     iPhone/iPad: Apple only allows them from the home screen version
 *  unsupported this browser can't do it
 *  soon        the server isn't set up to send yet
 */
export type PushState = 'on' | 'off' | 'blocked' | 'install' | 'unsupported' | 'soon';

type Nav = Navigator & { standalone?: boolean };
export const isIOS = () => Platform.OS === 'web'
  && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
export const isInstalled = () => Platform.OS === 'web'
  && ((navigator as Nav).standalone === true || window.matchMedia('(display-mode: standalone)').matches);
const supported = () => Platform.OS === 'web' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const bytes = (b64url: string) => {
  const raw = atob(b64url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64url.length / 4) * 4, '='));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};
const sameKey = (a: ArrayBuffer | null | undefined, b: Uint8Array) => {
  const x = a ? new Uint8Array(a) : null;
  return !!x && x.length === b.length && x.every((v, i) => v === b[i]);
};
async function worker() {
  await navigator.serviceWorker.register('/sw.js');
  return navigator.serviceWorker.ready;
}
async function serverKey(): Promise<string | null> {
  const { data, error } = await supabase.rpc('get_push_key');
  return error ? null : (data as string | null);
}
async function save(sub: PushSubscription) {
  const j = sub.toJSON();
  const { error } = await supabase.rpc('save_push_subscription', { p_endpoint: sub.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth });
  if (error) throw error;
}

export async function pushState(): Promise<PushState> {
  if (Platform.OS !== 'web') return 'unsupported';
  if (isIOS() && !isInstalled()) return 'install';
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  if (!(await serverKey())) return 'soon';
  if (Notification.permission !== 'granted') return 'off';
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ? 'on' : 'off';
}

/** Must be called straight from a tap: browsers refuse to ask otherwise. */
export async function turnOnPush(): Promise<PushState> {
  const answer = await Notification.requestPermission();
  if (answer === 'denied') return 'blocked';
  if (answer !== 'granted') return 'off';
  const [reg, key] = await Promise.all([worker(), serverKey()]);
  if (!key) return 'soon';
  await subscribe(reg, key);
  return 'on';
}
async function subscribe(reg: ServiceWorkerRegistration, key: string) {
  const k = bytes(key);
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub.options.applicationServerKey, k)) { await sub.unsubscribe(); sub = null; }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
  await save(sub);
}

/** Stops them on this device only. Call before signing out, so the next person here doesn't get your alerts. */
export async function turnOffPush() {
  if (!supported()) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await supabase.rpc('remove_push_subscription', { p_endpoint: sub.endpoint });
    await sub.unsubscribe();
  } catch { /* the server drops dead devices on its own */ }
}

/** On every open: browsers quietly replace device addresses, and whoever signed in now owns this device. */
export async function refreshPush() {
  if (!supported() || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg || !(await reg.pushManager.getSubscription())) return;   // turned off on purpose → leave it off
    const key = await serverKey();
    if (key) await subscribe(await worker(), key);
  } catch { /* try again next time */ }
}
