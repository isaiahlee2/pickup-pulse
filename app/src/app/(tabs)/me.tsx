import { useCallback, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';

import { HomeScreenHint } from '@/components/home-screen-hint';
import { Text, TextInput } from '@/components/text';
import { Avatar, Button, field, Label, Pill, TabFooter, Title } from '@/components/ui';
import { getPreciseFix } from '@/hooks/use-location';
import { useUserId } from '@/hooks/use-session';
import { friendlyError, supabase } from '@/lib/supabase';
import { alert } from '@/lib/alert';
import { C, SPORTS, TAB_SPACE } from '@/lib/theme';
import { kmToMi, miToKm } from '@/lib/units';

type Profile = { username: string; display_name: string; preferred_sports: string[]; total_checkins: number; total_games_posted: number };
type Settings = { home_lat: number | null; home_lng: number | null; notify_nearby_games: boolean; notify_friends: boolean; notify_still_going: boolean; notify_radius_km: number; push_token: string | null };

export default function Me() {
  const uid = useUserId();
  const [p, setP] = useState<Profile | null>(null);
  const [st, setSt] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!uid) return;
    const [{ data: prof }, { data: set }] = await Promise.all([
      supabase.from('users').select('username, display_name, preferred_sports, total_checkins, total_games_posted').eq('id', uid).single(),
      supabase.from('user_settings').select('home_lat, home_lng, notify_nearby_games, notify_friends, notify_still_going, notify_radius_km, push_token').eq('user_id', uid).single(),
    ]);
    setP(prof as Profile); setSt(set as Settings);
  }, [uid]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function saveProfile() {
    if (!p || !uid) return;
    setSaving(true);
    const { error } = await supabase.from('users')
      .update({ username: p.username.trim(), display_name: p.display_name.trim(), preferred_sports: p.preferred_sports }).eq('id', uid);
    setSaving(false);
    if (error) alert('Couldn\'t save', error.message.includes('users_username_key') ? 'That username is taken.' : friendlyError(error));
    else alert('Saved');
  }
  async function setSetting(patch: Partial<Settings>) {
    if (!uid || !st) return;
    setSt({ ...st, ...patch });
    const { error } = await supabase.from('user_settings').update(patch).eq('user_id', uid);
    if (error) { alert('Couldn\'t save', friendlyError(error)); load(); }
  }
  async function setHome() {
    try {
      const fix = await getPreciseFix();
      await setSetting({ home_lat: fix.lat, home_lng: fix.lng });
      alert('Home area set', 'You\'ll hear about games near here. (Only you can see this.)');
    } catch (e) { alert('Location needed', friendlyError(e)); }
  }

  if (!p || !st) return <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} />;
  const toggleSport = (sp: string) => setP({ ...p, preferred_sports: p.preferred_sports.includes(sp) ? p.preferred_sports.filter((x) => x !== sp) : [...p.preferred_sports, sp] });

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: TAB_SPACE + 20, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Avatar name={p.display_name} id={uid ?? p.username} size={60} />
          <View style={{ flex: 1, minWidth: 0 }}><Title>{p.display_name}</Title><Text style={s.dim}>@{p.username}</Text></View>
        </View>
        <View style={s.stats}>
          {[['verified check-ins', p.total_checkins, C.mint], ['games posted', p.total_games_posted, C.orange]].map(([k, v, bg]) => (
            <View key={k} style={[s.stat, { backgroundColor: bg as string }]}><Text style={s.statV}>{v}</Text><Text style={s.statK}>{k}</Text></View>
          ))}
        </View>

        <HomeScreenHint />
        <Label>Name</Label>
        <TextInput accessibilityLabel="Name" style={s.input} value={p.display_name} onChangeText={(t) => setP({ ...p, display_name: t })} />
        <Label>Username (friends add you with this)</Label>
        <TextInput accessibilityLabel="Username" style={s.input} value={p.username} autoCapitalize="none" onChangeText={(t) => setP({ ...p, username: t })} />
        <Label>Your sports</Label>
        <View style={s.wrap}>{SPORTS.map((sp) => <Pill key={sp} label={sp} sport={sp} active={p.preferred_sports.includes(sp)} onPress={() => toggleSport(sp)} />)}</View>
        <Button label="Save profile" onPress={saveProfile} loading={saving} />

        <View style={{ height: 28 }} />
        <Label>Notifications</Label>
        {!st.push_token ? <Text style={s.warn}>{Platform.OS === 'web' ? 'Phone notifications come with the App Store version. For now, alerts land in your Inbox (the bell on the Games tab).' : 'Push isn’t active on this build yet (Expo Go can’t receive push). In-app alerts still work.'}</Text> : null}
        {([['notify_nearby_games', 'Games posted near me'], ['notify_friends', 'Crew invites & requests'], ['notify_still_going', '"Still going?" for my games']] as const).map(([key, label]) => (
          <View key={key} style={s.switchRow}>
            <Text style={s.setting}>{label}</Text>
            <Switch value={st[key]} onValueChange={(v) => setSetting({ [key]: v })} accessibilityLabel={label} trackColor={{ true: C.accent, false: C.disabled }} thumbColor={C.ink} {...({ activeThumbColor: C.ink } as object)} />
          </View>
        ))}
        <View style={s.switchRow}>
          <Text style={s.setting}>Alert radius: {kmToMi(st.notify_radius_km)} mi</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label="" icon="minus" accessibilityLabel="Smaller radius" variant="secondary" onPress={() => setSetting({ notify_radius_km: miToKm(Math.max(1, kmToMi(st.notify_radius_km) - 1)) })} />
            <Button label="" icon="plus" accessibilityLabel="Bigger radius" variant="secondary" onPress={() => setSetting({ notify_radius_km: miToKm(Math.min(30, kmToMi(st.notify_radius_km) + 1)) })} />
          </View>
        </View>
        <View style={{ height: 8 }} />
        <Button variant="secondary" icon="pin" label={st.home_lat ? 'Update my home area' : 'Set my home area for alerts'} onPress={setHome} />

        <View style={{ height: 28 }} />
        <Button variant="danger" label="Sign out" onPress={() => alert(
          'Sign out?',
          'Your account has no email or password, so signing out means you can\'t get back into it. Your games and crew stay behind.',
          [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out anyway', style: 'destructive', onPress: () => { supabase.auth.signOut(); } }],
        )} />
      </ScrollView>
      <TabFooter />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  dim: { color: C.textMuted, fontSize: 14 },
  stats: { flexDirection: 'row', gap: 10, marginVertical: 20 },
  stat: { flex: 1, borderColor: C.ink, borderWidth: 2, borderRadius: 18, padding: 12 },
  statV: { color: C.ink, fontSize: 30, lineHeight: 32, fontWeight: '800', letterSpacing: -1 },
  statK: { color: C.ink, fontSize: 13, fontWeight: '600' },
  input: { ...field, marginBottom: 18 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  setting: { color: C.text, fontSize: 16, fontWeight: '500', flex: 1, paddingRight: 12 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 },
  warn: { color: C.textDim, fontSize: 14, lineHeight: 20, marginBottom: 8 },
});
