import { Pressable, StyleSheet, View } from 'react-native';

import { formatStart } from '@/lib/game-time';
import { isLive, type Spot } from '@/lib/spots';
import { C } from '@/lib/theme';
import type { Trend } from '@/lib/types';
import { formatMiles } from '@/lib/units';
import { Text } from './text';
import { trendWhen } from './trends-list';
import { SportBadge } from './ui';

/** One line in the list under the map: a place, and what's happening there */
export function SpotRow({ spot, km, sport, trend, myId, onPress }: {
  spot: Spot; km: number | null; sport: string; trend?: Trend; myId: string | null; onPress: () => void;
}) {
  const g = spot.games[0];
  const live = !!g && isLive(g);
  const need = !g ? '' : g.creator_id === myId ? 'your game' : g.my_rsvp === 'confirmed' ? 'you’re in' : g.spots_open > 0 ? `need ${g.spots_open}` : 'full';
  const more = spot.games.length > 1 ? ` · +${spot.games.length - 1} more` : '';
  const types = spot.court?.sport_types ?? [];
  const sub = g ? `${g.sport} ${live ? 'on now' : formatStart(g.game_start_time).replace(/^To/, 'to')}, ${need}${more}`
    : trend ? `Usually busy ${trendWhen(trend)}`
    : `${types.map((t, i) => (i ? t.toLowerCase() : t)).join(', ')}${spot.court?.is_indoor ? ' · indoor' : ''}`;
  const dist = formatMiles(km);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.row, pressed && { backgroundColor: C.cardAlt }]} accessibilityRole="button"
      accessibilityLabel={`${spot.name}. ${sub}${dist ? `. ${dist} away` : ''}`}>
      <SportBadge sport={g?.sport ?? (types.includes(sport) ? sport : types[0]) ?? 'Other'} size={40} on={live} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.name} numberOfLines={1}>{spot.name}</Text>
        <Text style={[s.sub, g && { color: C.text, fontWeight: '600' }]} numberOfLines={1}>{sub}</Text>
      </View>
      {dist ? <Text style={s.dist}>{dist}</Text> : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 20, borderBottomWidth: 1, borderColor: C.soft },
  name: { fontSize: 16, lineHeight: 20, fontWeight: '700', letterSpacing: -0.2, color: C.text },
  sub: { fontSize: 14, lineHeight: 18, color: C.textDim, marginTop: 1 },
  dist: { fontSize: 14, fontWeight: '500', color: C.textDim },
});
