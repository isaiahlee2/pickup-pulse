import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { Text } from '@/components/text';
import { Empty } from '@/components/ui';
import { useUserId } from '@/hooks/use-session';
import { timeAgo } from '@/lib/game-time';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import type { InboxItem, NotificationType } from '@/lib/types';

const ICON: Record<NotificationType, IconName> = {
  nearby_game: 'pin', friend_invite: 'invite', friend_request: 'crew', friend_accepted: 'crew', still_going_ping: 'clock',
  rsvp_update: 'check', game_starting: 'clock', game_verified: 'check', game_full: 'check', game_ended: 'x',
  game_reminder: 'clock', spot_opened: 'check', new_message: 'chat',
};

/** Everything that was "sent" to you: crew invites, RSVPs on your games, nearby games, requests. */
export default function Inbox() {
  const uid = useUserId();
  const [items, setItems] = useState<InboxItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.rpc('get_inbox', { p_limit: 60 });
    setItems((data ?? []) as InboxItem[]);
    setNow(Date.now());
    setLoading(false);
    // Opening the inbox counts as reading it (the dots stay until you leave)
    if (uid) await supabase.from('notifications').update({ is_read: true }).eq('recipient_id', uid).eq('is_read', false);
  }, [uid]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const open = (n: InboxItem) => {
    if (n.game_id) router.push({ pathname: '/game/[id]', params: { id: n.game_id } });
    else if (n.type === 'friend_request' || n.type === 'friend_accepted') router.push('/crew');
  };

  return (
    <FlatList
      style={{ backgroundColor: C.bg }}
      data={items ?? []}
      keyExtractor={(n) => n.id}
      contentContainerStyle={{ padding: 16, paddingBottom: 40, maxWidth: 640, width: '100%', alignSelf: 'center' }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={C.ink} />}
      ListEmptyComponent={items ? <Empty icon="mail" title="Nothing yet" sub="Crew invites, players joining your games, and games near you show up here." /> : null}
      renderItem={({ item: n }) => {
        const over = n.game_status === 'ended' || n.game_status === 'cancelled';
        return (
          <Pressable onPress={() => open(n)} style={[s.row, !n.is_read && s.unread]} accessibilityRole="button">
            <View style={s.icon}><Icon name={ICON[n.type] ?? 'bell'} size={20} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.title} numberOfLines={2}>{n.title}</Text>
              <Text style={s.body} numberOfLines={2}>{n.body}{over ? ' · game over' : ''}</Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 6 }}>
              <Text style={s.time}>{timeAgo(n.created_at, now)}</Text>
              {!n.is_read ? <View style={s.dot} /> : null}
            </View>
          </Pressable>
        );
      }}
    />
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.cardAlt, borderColor: C.line, borderWidth: 1.5, borderRadius: 18, padding: 12, marginBottom: 10, minHeight: 60 },
  unread: { backgroundColor: C.card, borderColor: C.ink },
  icon: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  title: { color: C.text, fontSize: 16, lineHeight: 20, fontWeight: '800', letterSpacing: -0.2 },
  body: { color: C.textDim, fontSize: 14, lineHeight: 19, marginTop: 2 },
  time: { color: C.textMuted, fontSize: 13 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.ink },
});
