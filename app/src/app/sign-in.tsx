import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { codePending, EmailCode, switchingTo } from '@/components/email-code';
import { Icon, SportIcon } from '@/components/icons';
import { FONT, Text, TextInput } from '@/components/text';
import { Button, field } from '@/components/ui';
import { alert } from '@/lib/alert';
import { friendlyError, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';

/** "lebron james" → "lebronjames_482" (fits the username rule: 2–30 of a-z 0-9 _ .) */
function makeUsername(name: string) {
  const base = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '').slice(0, 20) || 'player';
  return `${base}_${Math.floor(100 + Math.random() * 900)}`;
}

/**
 * Beta sign-in: type a name, confirm 18+, and you're in — no email round-trip between a
 * flyer scan and the feed. Uses Supabase anonymous accounts; adding an email later (Me → Account)
 * makes it permanent, and "Log in" here gets back into one.
 * The database refuses any sign-up that didn't confirm 18+ (see 03_v2_1_features.sql).
 */
export default function SignIn() {
  const [login, setLogin] = useState(() => !!switchingTo.email || codePending());
  const [name, setName] = useState('');
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const clean = name.trim().replace(/\s+/g, ' ');

  async function start() {
    if (!adult || clean.length < 2) return;
    setBusy(true);
    const { data, error } = await supabase.auth.signInAnonymously({
      options: { data: { full_name: clean, adult_confirmed: true } },
    });
    if (error || !data.user) {
      setBusy(false);
      return alert('Couldn’t get you in', friendlyError(error ?? 'Unknown error'));
    }
    // Give them a readable @username friends can add (they can change it on the Me tab)
    for (let i = 0; i < 3; i++) {
      const { error: uerr } = await supabase.from('users')
        .update({ username: makeUsername(clean), display_name: clean }).eq('id', data.user.id);
      if (!uerr) break;
    }
    setBusy(false);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.wrap}>
        <View style={s.balls} aria-hidden>
          {(['Basketball', 'Volleyball', 'Soccer'] as const).map((sp, i) => (
            <View key={sp} style={[s.ball, i === 0 && { backgroundColor: C.accent }]}><SportIcon sport={sp} size={30} /></View>
          ))}
        </View>
        <View style={{ alignSelf: 'flex-start' }}>
          <Text style={s.brand} accessibilityRole="header">{'pickup\npulse'}</Text>
        </View>
        <Text style={s.tag}>See who’s playing right now, and jump in.</Text>
        {login ? (
          <>
            <Text style={s.label}>Log in with your email</Text>
            <EmailCode mode="login" startWith={switchingTo.email} onDone={() => { switchingTo.email = ''; /* the new session moves us on */ }} />
            <Pressable onPress={() => { switchingTo.email = ''; setLogin(false); }} style={s.swap} accessibilityRole="button"><Text style={s.swapText}>New here? Start with just a name</Text></Pressable>
          </>
        ) : (
          <>
        <Text style={s.label}>What should players call you?</Text>
        <TextInput style={s.input} placeholder="First name or nickname"
          autoCapitalize="words" autoComplete="name" maxLength={40} value={name} onChangeText={setName}
          onSubmitEditing={start} returnKeyType="go" accessibilityLabel="Your name" />

        <Pressable onPress={() => setAdult(!adult)} style={s.check} accessibilityRole="checkbox"
          accessibilityState={{ checked: adult }} accessibilityLabel="I'm 18 or older">
          <View style={[s.box, adult && s.boxOn]}>{adult ? <Icon name="check" size={18} width={3} /> : null}</View>
          <Text style={s.checkText}>I’m 18 or older</Text>
        </Pressable>

        <Button label="Let’s play" onPress={start} loading={busy} disabled={clean.length < 2 || !adult} />
        <Pressable onPress={() => setLogin(true)} style={s.swap} accessibilityRole="button"><Text style={s.swapText}>Been here before? Log in with your email</Text></Pressable>
          </>
        )}
        <Text style={s.fine}>By continuing you agree to the <Link href="/terms" style={s.link}>terms</Link> and <Link href="/privacy" style={s.link}>privacy</Link> pages.</Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', padding: 24, maxWidth: 440, width: '100%', alignSelf: 'center' },
  balls: { flexDirection: 'row', gap: 10, marginBottom: 26 },
  ball: { backgroundColor: C.card, width: 56, height: 56, borderRadius: 28, borderWidth: 1.5, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  brand: { color: C.text, fontSize: 60, lineHeight: 54, fontWeight: '800', letterSpacing: -2.6 },
  tag: { color: C.textDim, fontSize: 17, fontWeight: '500', marginTop: 12, marginBottom: 28 },
  label: { color: C.text, fontSize: 16, fontWeight: '800', marginBottom: 8 },
  input: { ...field, minHeight: 54, fontSize: 18, marginBottom: 10 },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, marginBottom: 12 },
  box: { width: 28, height: 28, borderRadius: 9, borderWidth: 1.5, borderColor: C.ink, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: C.accent },
  checkText: { color: C.text, fontSize: 16, fontWeight: '600' },
  swap: { minHeight: 48, justifyContent: 'center', alignItems: 'center', marginTop: 6 },
  swapText: { color: C.text, fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
  fine: { color: C.textDim, fontSize: 13, marginTop: 8, lineHeight: 19, textAlign: 'center' },
  link: { color: C.textDim, textDecorationLine: 'underline', fontFamily: FONT },
});
