import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { friendlyError, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { Text, TextInput } from './text';
import { Button, field } from './ui';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
type Mode = 'save' | 'login';

/** Set just before signing out to switch accounts, so the sign-in screen opens on "Log in" with the email filled in */
export const switchingTo = { email: '' };

// Reading the code means leaving for your mail app, and iPhones often reload home screen apps on the way back.
// Remember that a code was sent, so you return to the code box instead of starting over.
const KEY = 'pp_code_sent';
const remember = (mode: Mode, email: string) => { try { window.localStorage.setItem(KEY, JSON.stringify({ mode, email, at: Date.now() })); } catch { /* fine */ } };
const forget = () => { try { window.localStorage.removeItem(KEY); } catch { /* fine */ } };
function recall(mode: Mode): string {
  try {
    const x = JSON.parse(window.localStorage.getItem(KEY) ?? 'null');
    return x?.mode === mode && typeof x.email === 'string' && Date.now() - x.at < 30 * 60_000 ? x.email : '';
  } catch { return ''; }
}
export const codePending = () => !!recall('login');

function explain(err: { message?: string; code?: string }, mode: Mode): string {
  const code = err.code ?? '';
  const msg = err.message ?? '';
  if (code === 'otp_expired' || /expired|invalid.*token|token.*invalid/i.test(msg)) return 'That code didn’t work. Check it, or send a new one.';
  if (code.includes('rate_limit') || /rate limit|security purposes/i.test(msg)) return 'Too many tries. Wait a minute, then send a new code.';
  if (mode === 'login' && (code === 'otp_disabled' || /signups not allowed/i.test(msg))) return 'No account uses that email yet.';
  if (/not authorized|sending/i.test(msg)) return 'We couldn’t send the email. Try again in a bit.';
  return friendlyError(err);
}

/**
 * Email → 6-digit code → done.
 *  save:  ties the account you're already using to an email. Name, crew and check-ins stay put.
 *  login: gets you back into an account that was saved before.
 */
export function EmailCode({ mode, onDone, onTaken, startWith = '' }: { mode: Mode; onDone: () => void; onTaken?: (email: string) => void; startWith?: string }) {
  const [email, setEmail] = useState(startWith);
  const [sentTo, setSentTo] = useState(() => (startWith ? '' : recall(mode)));
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const clean = email.trim().toLowerCase();

  async function send(to = clean) {
    if (!EMAIL.test(to) || busy) return;
    setBusy(true); setError(''); setNote('');
    const { error: err } = mode === 'save'
      ? await supabase.auth.updateUser({ email: to })
      : await supabase.auth.signInWithOtp({ email: to, options: { shouldCreateUser: false } });
    setBusy(false);
    if (err) {
      if (mode === 'save' && (err.code === 'email_exists' || /already.*registered/i.test(err.message)) && onTaken) return onTaken(to);
      return setError(explain(err, mode));
    }
    if (sentTo === to) setNote('Sent a new one.');
    setSentTo(to); setCode(''); remember(mode, to);
  }
  async function verify() {
    if (code.length < 6 || busy) return;
    setBusy(true); setError(''); setNote('');
    const { error: err } = await supabase.auth.verifyOtp({ email: sentTo, token: code, type: mode === 'save' ? 'email_change' : 'email' });
    setBusy(false);
    if (err) return setError(explain(err, mode));
    forget();
    onDone();
  }

  return (
    <View style={{ gap: 10 }}>
      {!sentTo ? (
        <>
          <TextInput style={s.input} value={email} onChangeText={(t) => { setEmail(t); setError(''); }} placeholder="you@email.com" accessibilityLabel="Email"
            keyboardType="email-address" autoCapitalize="none" autoComplete="email" autoCorrect={false} maxLength={200} onSubmitEditing={() => send()} returnKeyType="go" />
          {error ? <Text style={s.error} accessibilityRole="alert">{error}</Text> : null}
          <Button label="Send me a code" onPress={() => send()} loading={busy} disabled={!EMAIL.test(clean)} />
        </>
      ) : (
        <>
          <Text style={s.text}>We sent a code to <Text style={{ fontWeight: '700', color: C.text }}>{sentTo}</Text>. It can take a minute. Check spam too.</Text>
          <TextInput style={[s.input, s.code]} value={code} onChangeText={(t) => { setCode(t.replace(/\D/g, '').slice(0, 10)); setError(''); }} placeholder="Code" accessibilityLabel="Code from the email"
            keyboardType="number-pad" inputMode="numeric" autoComplete="one-time-code" autoFocus onSubmitEditing={verify} returnKeyType="go" />
          {error ? <Text style={s.error} accessibilityRole="alert">{error}</Text> : null}
          {note ? <Text style={s.text}>{note}</Text> : null}
          <Button label={mode === 'save' ? 'Save my account' : 'Log in'} onPress={verify} loading={busy} disabled={code.length < 6} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button style={{ flex: 1 }} variant="secondary" label="Send again" onPress={() => send(sentTo)} disabled={busy} />
            <Button style={{ flex: 1 }} variant="secondary" label="Change email" onPress={() => { forget(); setSentTo(''); setCode(''); setError(''); setNote(''); }} disabled={busy} />
          </View>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  input: { ...field, minHeight: 52, fontSize: 17 },
  code: { fontSize: 24, fontWeight: '700', letterSpacing: 6, textAlign: 'center' },
  text: { color: C.textDim, fontSize: 15, lineHeight: 21 },
  error: { color: C.dangerText, fontSize: 15, lineHeight: 20, fontWeight: '600' },
});
