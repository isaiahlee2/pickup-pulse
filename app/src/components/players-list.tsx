import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import type { GameStatus, Player } from '@/lib/types';
import { Text } from './text';
import { Avatar } from './ui';

const MIN = 60_000;

/**
 * Who's in and where they are: "Here ✓" needs a verified GPS check-in, "~4 min" is what
 * they said when joining, and "Late" means that time passed 10+ min ago with no check-in.
 * No live location tracking — the ETA is self-reported, the check-in is what's verified.
 */
function statusFor(p: Player, gameStatus: GameStatus, now: number): { text: string; color: string } {
  if (p.arrived) return { text: 'here ✓', color: C.greenText };
  if (p.role === 'waitlisted') return { text: 'waitlist', color: C.textMuted };
  if (p.role === 'host') return { text: 'host', color: C.text };
  if (gameStatus === 'upcoming') return { text: 'in', color: C.textDim };
  if (!p.eta_at) return { text: 'coming', color: C.textDim };
  const left = Math.round((new Date(p.eta_at).getTime() - now) / MIN);
  if (left > 0) return { text: `~${left} min away`, color: C.textDim };
  if (left > -10) return { text: 'should be there', color: C.textDim };
  return { text: 'late', color: C.warnText };
}

export function PlayersList({ gameId, gameStatus, version, now, myId }: {
  gameId: string; gameStatus: GameStatus; version: string; now: number; myId: string | null;
}) {
  const [players, setPlayers] = useState<Player[] | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.rpc('get_game_players', { p_game_id: gameId });
    setPlayers((data ?? []) as Player[]);
  }, [gameId]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load, version]);

  if (!players) return null;
  const here = players.filter((p) => p.arrived).length;
  return (
    <View style={s.box}>
      <Text style={s.head}>Who’s coming</Text>
      <Text style={s.count}>{players.length} on the app{here ? ` · ${here} checked in` : ''}</Text>
      <View style={s.grid}>
        {players.map((p) => {
          const st = statusFor(p, gameStatus, now);
          return (
            <Pressable key={p.user_id} style={s.player} onPress={() => router.push({ pathname: '/profile/[id]', params: { id: p.user_id } })}
              accessibilityRole="button" accessibilityLabel={`${p.display_name}, ${st.text}. View profile`}>
              <Avatar name={p.display_name} id={p.user_id} photo={p.avatar_url} size={34} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.name} numberOfLines={1}>{p.user_id === myId ? 'you' : p.display_name}</Text>
                <Text style={[s.status, { color: st.color }]} numberOfLines={1}>{st.text}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  box: { marginTop: 18 },
  head: { color: C.text, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 },
  count: { color: C.textDim, fontSize: 13, marginTop: 1, marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  player: { flexGrow: 1, flexBasis: '45%', minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.card, borderWidth: 1.5, borderColor: C.ink, borderRadius: 16, paddingVertical: 8, paddingHorizontal: 10 },
  name: { color: C.text, fontSize: 15, fontWeight: '800' },
  status: { fontSize: 13, fontWeight: '700' },
});
