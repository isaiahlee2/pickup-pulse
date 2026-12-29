import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { EmailCode, switchingTo } from '@/components/email-code';
import { Group, NavRow } from '@/components/nav-row';
import { Text } from '@/components/text';
import { Title } from '@/components/ui';
import { useSession } from '@/hooks/use-session';
import { alert } from '@/lib/alert';
import { deletePhotoFile } from '@/lib/photo';
import { friendlyError, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { turnOffPush } from '@/lib/web-push';

/** Save your account with an email, sign out, or delete it. */
export default function Account() {
  const { session } = useSession();
  const [justSaved, setJustSaved] = useState(false);
  const email = session?.user.email;

  async function signOut() {
    await turnOffPush();
    await supabase.auth.signOut();
  }
  function confirmSignOut() {
    if (email) return alert('Sign out?', `You can get back in any time with ${email}.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', onPress: signOut }]);
    alert('Sign out?', 'This account isn’t saved to an email, so you won’t be able to get back into it.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out anyway', style: 'destructive', onPress: signOut }]);
  }
  function confirmDelete() {
    alert('Delete your account?', 'Your profile, games, check-ins, crew and messages are erased for good. Players in your upcoming games are told they’re off.', [
      { text: 'Keep my account', style: 'cancel' },
      { text: 'Delete it', style: 'destructive', onPress: async () => {
        await turnOffPush();
        try { if (session) await deletePhotoFile(session.user.id); } catch (e) { return alert('Couldn’t delete it', friendlyError(e)); }
        const { error } = await supabase.rpc('delete_my_account');
        if (error) return alert('Couldn’t delete it', friendlyError(error));
        await supabase.auth.signOut({ scope: 'local' });
      } },
    ]);
  }
  function taken(e: string) {
    alert('That email already has an account', 'Log in to it instead? You’d leave this one behind, with anything you did on it.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log in to that one', onPress: async () => { switchingTo.email = e; await signOut(); } },
    ]);
  }

  if (!session) return null;
  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      {email ? (
        <View style={s.saved}>
          <Title>{justSaved ? 'You’re saved' : 'Your account is saved'}</Title>
          <Text style={s.lead}>Log in with <Text style={{ fontWeight: '700', color: C.text }}>{email}</Text> on any phone or computer. We only email you login codes.</Text>
        </View>
      ) : (
        <View style={s.saved}>
          <Title>Save your account</Title>
          <Text style={s.lead}>Right now it only lives in this browser. Add an email and you can get back in from any device. Your name, crew and check-ins stay the same, and we only email you login codes.</Text>
          <EmailCode mode="save" onDone={() => setJustSaved(true)} onTaken={taken} />
        </View>
      )}
      <Group>
        <NavRow first label="Sign out" onPress={confirmSignOut} />
        <NavRow label="Delete my account" danger onPress={confirmDelete} />
      </Group>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' },
  saved: { gap: 12, marginBottom: 30 },
  lead: { fontSize: 16, lineHeight: 23, color: C.textDim },
});
