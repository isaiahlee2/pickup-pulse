import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';

import { Icon } from '@/components/icons';
import { Text, TextInput } from '@/components/text';
import { Avatar, Button, CountBadge, Empty, field, Title } from '@/components/ui';
import { useUserId } from '@/hooks/use-session';
import { liveChannel } from '@/lib/live';
import { friendlyError, supabase } from '@/lib/supabase';
import { alert } from '@/lib/alert';
import { copyText, shareLink, siteOrigin } from '@/lib/share';
import { C } from '@/lib/theme';
import type { Conversation, CrewMember } from '@/lib/types';

export default function Crew() {
  const [crew, setCrew] = useState<CrewMember[]>([]);
  const [chats, setChats] = useState<Record<string, Conversation>>({});
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState('');
  const uid = useUserId();
  const [me, setMe] = useState<string | null>(null);   // my own @username, for sharing

  useEffect(() => {
    if (!uid) return;
    supabase.from('users').select('username').eq('id', uid).single()
      .then(({ data }) => setMe((data as { username: string } | null)?.username ?? null));
  }, [uid]);

  async function shareMe() {
    if (!me) return;
    const r = await shareLink({ title: 'Pickup Pulse', text: `Add me on Pickup Pulse — I'm @${me}. We can see each other's games.`, url: siteOrigin() });
    if (r === 'copied') alert('Link copied', 'Paste it in your group chat.');
  }
  async function copyMe() {
    if (!me) return;
    const r = await copyText(`@${me}`);
    alert(r === 'copied' ? 'Copied' : 'Your username', `@${me}`);
  }

  const load = useCallback(async () => {
    const [{ data, error }, convos] = await Promise.all([supabase.rpc('get_crew'), supabase.rpc('get_conversations')]);
    if (!error) setCrew((data ?? []) as CrewMember[]);
    if (!convos.error) setChats(Object.fromEntries(((convos.data ?? []) as Conversation[]).map((c) => [c.friend_id, c])));
    setLoading(false);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  // A new message to me → refresh previews/unread
  useEffect(() => {
    if (!uid) return;
    const channel = liveChannel(`crew-dms-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `recipient_id=eq.${uid}` }, () => { load(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [uid, load]);

  async function add() {
    const { data, error } = await supabase.rpc('send_friend_request', { p_username: username.trim().replace(/^@/, '') });
    if (error) return alert('Hmm', friendlyError(error));
    alert(data?.status === 'accepted' ? 'You’re now crew' : 'Request sent');
    setUsername(''); load();
  }
  async function respond(m: CrewMember, accept: boolean) {
    const { error } = await supabase.rpc('respond_friend_request', { p_friendship_id: m.friendship_id, p_accept: accept });
    if (error) alert('Hmm', friendlyError(error));
    load();
  }
  function manage(m: CrewMember) {
    alert(m.display_name, `@${m.username}`, [
      { text: 'Remove from crew', onPress: async () => { await supabase.rpc('remove_or_block_friend', { p_user_id: m.user_id, p_block: false }); load(); } },
      { text: 'Block', style: 'destructive', onPress: async () => { await supabase.rpc('remove_or_block_friend', { p_user_id: m.user_id, p_block: true }); load(); } },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={s.top}>
        <Title style={{ marginBottom: 14 }}>Your crew</Title>
        <View style={s.addRow}>
          <TextInput style={s.input} placeholder="Add by @username"
            accessibilityLabel="Add by username" autoCorrect={false} autoCapitalize="none" value={username} onChangeText={setUsername} onSubmitEditing={add} />
          <Button label="Add" onPress={add} disabled={username.trim().length < 2} style={{ paddingHorizontal: 18 }} />
        </View>
      </View>
      <FlatList
        data={crew}
        keyExtractor={(m) => m.friendship_id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24, maxWidth: 640, width: '100%', alignSelf: 'center' }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={C.ink} />}
        ListEmptyComponent={loading ? null : (
          <View>
            <Empty icon="crew" title="No crew yet" sub="Your crew sees when you post or join a game. Send friends your link and have them add you." />
            {me ? (
              <View style={{ gap: 12 }}>
                <Button label="Share my invite link" onPress={shareMe} />
                <Button label={`Copy my username · @${me}`} variant="secondary" onPress={copyMe} />
              </View>
            ) : null}
          </View>
        )}
        renderItem={({ item: m }) => {
          const chat = chats[m.user_id];
          const friends = m.status === 'accepted';
          const sub = m.incoming ? 'Wants to join your crew' : m.status === 'pending' ? 'Request sent'
            : chat ? `${chat.last_from_me ? 'You: ' : ''}${chat.last_body}` : m.active_game_label ?? `@${m.username}`;
          return (
            <Pressable
              onPress={() => friends ? router.push({ pathname: '/chat/[id]', params: { id: m.user_id } }) : router.push({ pathname: '/profile/[id]', params: { id: m.user_id } })}
              onLongPress={() => friends && manage(m)}
              style={[s.card, m.status === 'pending' && !m.incoming && { opacity: 0.6 }]}
              accessibilityRole="button" accessibilityLabel={friends ? `Message ${m.display_name}${chat?.unread ? `, ${chat.unread} unread` : ''}` : m.display_name}>
              <Pressable onPress={() => router.push({ pathname: '/profile/[id]', params: { id: m.user_id } })} hitSlop={4}
                accessibilityRole="button" accessibilityLabel={`${m.display_name}'s profile`}>
                <View>
                  <Avatar name={m.display_name} id={m.user_id} photo={m.avatar_url} size={44} />
                  {m.active_game_id ? <View style={s.onDot} /> : null}
                </View>
              </Pressable>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.name} numberOfLines={1}>{m.display_name}</Text>
                <Text style={[s.status, chat?.unread ? { color: C.text, fontWeight: '800' } : m.active_game_label && !chat ? { color: C.greenText, fontWeight: '700' } : null]} numberOfLines={1}>
                  {sub}
                </Text>
              </View>
              {m.incoming ? (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button label="" icon="check" accessibilityLabel={`Accept ${m.display_name}`} onPress={() => respond(m, true)} />
                  <Button label="" icon="x" accessibilityLabel={`Decline ${m.display_name}`} variant="secondary" onPress={() => respond(m, false)} />
                </View>
              ) : friends ? (
                chat?.unread ? <CountBadge n={chat.unread} /> : <Icon name="chat" size={22} />
              ) : null}
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  top: { padding: 16, paddingBottom: 18, maxWidth: 640, width: '100%', alignSelf: 'center' },
  addRow: { flexDirection: 'row', gap: 10 },
  input: { ...field, flex: 1, minWidth: 0 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderColor: C.line, borderWidth: 1.5, borderRadius: 18, padding: 12, marginBottom: 10 },
  onDot: { position: 'absolute', bottom: -2, right: -2, width: 15, height: 15, borderRadius: 8, backgroundColor: C.accent, borderWidth: 1.5, borderColor: C.ink },
  name: { color: C.text, fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  status: { color: C.textDim, fontSize: 14, marginTop: 1 },
});
