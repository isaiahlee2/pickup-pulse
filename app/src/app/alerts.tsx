import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Group, SwitchRow } from '@/components/nav-row';
import { Text } from '@/components/text';
import { Button, IconButton, Label, Title } from '@/components/ui';
import { getPreciseFix } from '@/hooks/use-location';
import { useSession } from '@/hooks/use-session';
import { alert } from '@/lib/alert';
import { friendlyError, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { kmToMi, miToKm } from '@/lib/units';
import { isInstalled, isIOS, pushState, turnOffPush, turnOnPush, type PushState } from '@/lib/web-push';

type Settings = { alerts_off: string[]; home_lat: number | null; home_lng: number | null; notify_radius_km: number; dnd_start: string | null; dnd_end: string | null };
const COLS = 'alerts_off, home_lat, home_lng, notify_radius_km, dnd_start, dnd_end';

const YOUR_GAMES = [
  ['reminder', 'Starting soon', '30 minutes before a game you’re in'],
  ['cancelled', 'Game cancelled', undefined],
  ['spot', 'Off the waitlist', 'When a spot opens and it’s yours'],
  ['roster', 'Who’s in', 'People joining or dropping out'],
  ['still_going', '“Still going?”', 'So your game stays on the map'],
] as const;
const CREW = [
  ['invite', 'Game invites', undefined],
  ['message', 'Messages', undefined],
  ['crew', 'Crew requests', undefined],
] as const;

/** Turn notifications on for this device, and pick which ones you want. */
export default function Alerts() {
  const { session } = useSession();
  const uid = session?.user.id;
  const saved = !!session?.user.email;
  const [push, setPush] = useState<PushState | null>(null);
  const [st, setSt] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);

  const load = useCallback(async () => {
    if (!uid) return;
    const [{ data }, state] = await Promise.all([
      supabase.from('user_settings').select(COLS).eq('user_id', uid).single(),
      pushState().catch((): PushState => 'unsupported'),
    ]);
    setSt(data as Settings | null); setPush(state);
  }, [uid]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function save(patch: Partial<Settings>) {
    if (!uid || !st) return;
    setSt({ ...st, ...patch });
    const { error } = await supabase.from('user_settings').update(patch).eq('user_id', uid);
    if (error) { alert('Couldn’t save', friendlyError(error)); load(); }
  }
  async function turnOn() {
    setBusy(true);
    try { setPush(await turnOnPush()); } catch (e) { alert('Couldn’t turn them on', friendlyError(e)); }
    setBusy(false);
  }
  async function turnOff() { setBusy(true); await turnOffPush(); setPush('off'); setBusy(false); }
  async function setHome() {
    setLocating(true);
    try { const f = await getPreciseFix(); await save({ home_lat: f.lat, home_lng: f.lng }); } catch (e) { alert('Location needed', friendlyError(e)); }
    setLocating(false);
  }

  if (!st || !push) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  const isOn = (k: string) => !st.alerts_off.includes(k);
  const toggle = (k: string) => (v: boolean) => save({ alerts_off: v ? st.alerts_off.filter((x) => x !== k) : [...st.alerts_off, k] });
  const mi = kmToMi(st.notify_radius_km);

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={s.page}>
      <View style={s.top}>
        {push === 'on' ? (
          <>
            <View style={s.onRow}><View style={s.tick}><Icon name="check" size={18} width={2.8} /></View><Title style={{ flex: 1 }}>Notifications are on</Title></View>
            <Text style={s.lead}>You’ll hear from us on this device even when the site is closed.</Text>
            <Button variant="secondary" label="Turn off on this device" onPress={turnOff} loading={busy} />
          </>
        ) : push === 'off' ? (
          <>
            <Title>Hear about games</Title>
            <Text style={s.lead}>Get a notification on this device, even when the site is closed. You pick which ones below.</Text>
            <Button icon="bell" label="Turn on notifications" onPress={turnOn} loading={busy} />
          </>
        ) : push === 'install' ? (
          <>
            <Title>Get notifications on iPhone</Title>
            <Text style={s.lead}>Apple only allows them from your home screen. It takes about a minute.</Text>
            <Step n={1} done={saved} title={saved ? 'Account saved' : 'Save your account'} text={saved ? undefined : 'The home screen version starts signed out, so you’ll need an email to get back in.'}>
              {saved ? null : <Button label="Add my email" onPress={() => router.push('/account')} />}
            </Step>
            <Step n={2} title="Add it to your home screen" text="Tap Share in your browser, then Add to Home Screen." />
            <Step n={3} title="Open it from the new icon" text="Log in with your email, then come back here: Me, then Notifications." />
          </>
        ) : push === 'blocked' ? (
          <>
            <Title>Notifications are blocked</Title>
            <Text style={s.lead}>{isIOS() && isInstalled()
              ? 'Open your iPhone’s Settings, tap Notifications, find Pickup Pulse and allow them. Then reopen this page.'
              : 'Your browser is blocking them for this site. Tap the icon next to the web address, allow notifications, then reload.'}</Text>
          </>
        ) : (
          <>
            <Title>{push === 'soon' ? 'Almost ready' : 'Not on this browser'}</Title>
            <Text style={s.lead}>{push === 'soon' ? 'Notifications aren’t switched on yet. Your choices below are saved for when they are.' : 'This browser can’t do notifications. Try Chrome or Safari. Everything still lands in your Inbox.'}</Text>
          </>
        )}
      </View>

      <Label>Near you</Label>
      <Group>
        <SwitchRow first label="New games near me" detail="Up to 5 a day, for the sports on your profile" value={isOn('nearby')} onChange={toggle('nearby')} />
        {isOn('nearby') ? (
          <>
            <View style={s.sub}>
              <View style={{ flex: 1 }}>
                <Text style={s.subLabel}>{st.home_lat ? 'Your area is set' : 'Set your area first'}</Text>
                <Text style={s.subText}>{st.home_lat ? 'Only you can see it.' : 'So we know what counts as near you. Only you can see it.'}</Text>
              </View>
              <Button variant={st.home_lat ? 'secondary' : 'primary'} label={st.home_lat ? 'Update' : 'Use my location'} style={{ paddingHorizontal: 16 }} onPress={setHome} loading={locating} />
            </View>
            <View style={s.sub}>
              <Text style={[s.subLabel, { flex: 1 }]}>Within {mi} {mi === 1 ? 'mile' : 'miles'}</Text>
              <IconButton icon="minus" size={44} label="Closer" onPress={() => save({ notify_radius_km: miToKm(Math.max(1, mi - 1)) })} />
              <IconButton icon="plus" size={44} label="Farther" onPress={() => save({ notify_radius_km: miToKm(Math.min(30, mi + 1)) })} />
            </View>
          </>
        ) : null}
      </Group>

      <Label>Games you’re in</Label>
      <Group>{YOUR_GAMES.map(([k, label, detail], i) => <SwitchRow key={k} first={!i} label={label} detail={detail} value={isOn(k)} onChange={toggle(k)} />)}</Group>

      <Label>Crew</Label>
      <Group>{CREW.map(([k, label, detail], i) => <SwitchRow key={k} first={!i} label={label} detail={detail} value={isOn(k)} onChange={toggle(k)} />)}</Group>

      <Group>
        <SwitchRow first label="Quiet hours, 10 PM to 8 AM" detail="Only alerts about games you’re in, like reminders and cancellations, come through." value={!!st.dnd_start && !!st.dnd_end}
          onChange={(v) => save(v ? { dnd_start: '22:00', dnd_end: '08:00' } : { dnd_start: null, dnd_end: null })} />
      </Group>
    </ScrollView>
  );
}

function Step({ n, title, text, done, children }: { n: number; title: string; text?: string; done?: boolean; children?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={[s.num, done && { backgroundColor: C.accent }]}>{done ? <Icon name="check" size={16} width={3} /> : <Text style={{ fontSize: 15, fontWeight: '700', color: C.ink }}>{n}</Text>}</View>
      <View style={{ flex: 1, gap: 8, paddingTop: 4 }}>
        <View>
          <Text style={s.subLabel}>{title}</Text>
          {text ? <Text style={s.subText}>{text}</Text> : null}
        </View>
        {children}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' },
  top: { gap: 14, marginBottom: 30 },
  onRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tick: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.accent, borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  lead: { fontSize: 16, lineHeight: 23, color: C.textDim },
  num: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: C.ink, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  sub: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderColor: C.soft },
  subLabel: { fontSize: 16, lineHeight: 21, fontWeight: '600', color: C.text },
  subText: { fontSize: 14, lineHeight: 19, color: C.textDim, marginTop: 1 },
});
