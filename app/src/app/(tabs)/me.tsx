import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, router, useFocusEffect } from 'expo-router';

import { Group, NavRow } from '@/components/nav-row';
import { PhotoButton } from '@/components/photo-button';
import { FONT, Text, TextInput } from '@/components/text';
import { Button, field, Label, Pill, Title } from '@/components/ui';
import { useSession } from '@/hooks/use-session';
import { friendlyError, supabase } from '@/lib/supabase';
import { alert } from '@/lib/alert';
import { C, SPORTS } from '@/lib/theme';
import { pushState, type PushState } from '@/lib/web-push';

type Profile = { username: string; display_name: string; avatar_url: string | null; preferred_sports: string[]; total_checkins: number; total_games_posted: number };

export default function Me() {
  const { session } = useSession();
  const uid = session?.user.id ?? null;
  const email = session?.user.email;
  const [p, setP] = useState<Profile | null>(null);
  const [push, setPush] = useState<PushState | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!uid) return;
    const [{ data: prof }, state] = await Promise.all([
      supabase.from('users').select('username, display_name, avatar_url, preferred_sports, total_checkins, total_games_posted').eq('id', uid).single(),
      pushState().catch((): PushState => 'unsupported'),
    ]);
    setP(prof as Profile); setPush(state);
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

  if (!p) return <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} />;
  const toggleSport = (sp: string) => setP({ ...p, preferred_sports: p.preferred_sports.includes(sp) ? p.preferred_sports.filter((x) => x !== sp) : [...p.preferred_sports, sp] });

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
          {uid ? <PhotoButton uid={uid} name={p.display_name} version={p.avatar_url} onChange={(v) => setP((o) => (o ? { ...o, avatar_url: v } : o))} /> : null}
          <View style={{ flex: 1, minWidth: 0 }}><Title>{p.display_name}</Title><Text style={s.dim}>@{p.username}</Text></View>
        </View>
        <View style={s.stats}>
          {[['Verified check-ins', p.total_checkins], ['Games posted', p.total_games_posted]].map(([k, v]) => (
            <View key={k} style={s.stat}><Text style={s.statV}>{v}</Text><Text style={s.statK}>{k}</Text></View>
          ))}
        </View>

        <Group>
          <NavRow first icon={email ? 'check' : 'alert'} label={email ? 'Account' : 'Save your account'} detail={email ?? 'It only lives in this browser right now'} onPress={() => router.push('/account')} />
          <NavRow icon="bell" label="Notifications" detail={push === 'on' ? 'On for this device' : push === 'blocked' ? 'Blocked in your browser' : 'Off on this device'} onPress={() => router.push('/alerts')} />
        </Group>
        <Label>Name</Label>
        <TextInput accessibilityLabel="Name" style={s.input} value={p.display_name} onChangeText={(t) => setP({ ...p, display_name: t })} />
        <Label>Username (friends add you with this)</Label>
        <TextInput accessibilityLabel="Username" style={s.input} value={p.username} autoCapitalize="none" onChangeText={(t) => setP({ ...p, username: t })} />
        <Label>Your sports</Label>
        <View style={s.wrap}>{SPORTS.map((sp) => <Pill key={sp} label={sp} sport={sp} active={p.preferred_sports.includes(sp)} onPress={() => toggleSport(sp)} />)}</View>
        <Button label="Save profile" onPress={saveProfile} loading={saving} />

        <View style={s.legal}>
          <Link href="/privacy" style={s.link}>Privacy</Link>
          <Link href="/terms" style={s.link}>Terms</Link>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  dim: { color: C.textMuted, fontSize: 14 },
  stats: { flexDirection: 'row', gap: 10, marginVertical: 20 },
  stat: { flex: 1, backgroundColor: C.card, borderRadius: 18, padding: 12 },
  statV: { color: C.ink, fontSize: 30, lineHeight: 32, fontWeight: '800', letterSpacing: -1 },
  statK: { color: C.ink, fontSize: 13, fontWeight: '600' },
  input: { ...field, marginBottom: 18 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  legal: { flexDirection: 'row', justifyContent: 'center', gap: 24, marginTop: 28 },
  link: { color: C.textDim, fontSize: 15, textDecorationLine: 'underline', fontFamily: FONT, padding: 8 },
});
