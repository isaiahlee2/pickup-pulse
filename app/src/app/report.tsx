import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { goBackOr } from '@/lib/nav';
import { Text, TextInput } from '@/components/text';
import { Button, Choice, field, Title } from '@/components/ui';
import { useUserId } from '@/hooks/use-session';
import { alert } from '@/lib/alert';
import { friendlyError, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';

const REASONS = [
  ['fake_game', 'Fake or misleading game'],
  ['wrong_location', 'Wrong location'],
  ['spam', 'Spam'],
  ['harassment', 'Harassment or threats'],
  ['inappropriate_content', 'Inappropriate content'],
  ['fake_checkin', 'Faking check-ins'],
  ['other', 'Something else'],
] as const;

/** Reports land in the database's reports table for review (Supabase → Table Editor → reports). */
export default function Report() {
  const { gameId, userId } = useLocalSearchParams<{ gameId?: string; userId?: string }>();
  const uid = useUserId();
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  async function send() {
    if (!uid || !reason) return;
    setBusy(true);
    const { error } = await supabase.from('reports').insert({
      reporter_id: uid, reported_user_id: userId ?? null, reported_game_id: gameId ?? null,
      reason, description: details.trim() || null,
    });
    setBusy(false);
    if (error) return alert('Couldn’t send', friendlyError(error));
    alert('Report sent', 'Thanks — it’ll be reviewed. You can also block this player from their profile.');
    goBackOr();
  }

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={s.wrap}>
      <Title style={{ marginBottom: 16 }}>what’s wrong?</Title>
      {REASONS.map(([key, label]) => (
        <Choice key={key} label={label} on={reason === key} onPress={() => setReason(key)} />
      ))}
      <TextInput style={s.input} value={details} onChangeText={setDetails} maxLength={500} multiline
        placeholder="Anything else? (optional)" accessibilityLabel="Details" />
      <Button label="Send report" onPress={send} disabled={!reason} loading={busy} />
      <Text style={s.fine}>If someone is in danger, call 911.</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { padding: 20, paddingBottom: 40, maxWidth: 520, width: '100%', alignSelf: 'center' },
  input: { ...field, marginVertical: 12, minHeight: 84, textAlignVertical: 'top' },
  fine: { color: C.textDim, fontSize: 14, textAlign: 'center', marginTop: 14 },
});
