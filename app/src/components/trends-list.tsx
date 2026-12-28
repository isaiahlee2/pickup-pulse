import { StyleSheet, View } from 'react-native';

import { useTrends } from '@/hooks/use-trends';
import { C, DAYS } from '@/lib/theme';
import type { Trend } from '@/lib/types';
import { Text } from './text';
import { SportBadge } from './ui';

const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
export const trendWhen = (t: Trend) => `${t.day_of_week === new Date().getDay() ? 'today' : `${DAYS[t.day_of_week]}s`} around ${hourLabel(t.hour_of_day)}`;

/** "Usually busy" predictions — shown when things are quiet so the app is never a dead end. */
export function TrendsList({ sport, locationId }: { sport: string; locationId?: string }) {
  const trends = (useTrends(sport) ?? []).filter((t) => !locationId || t.location_id === locationId).slice(0, 8);
  if (trends.length === 0) return null;
  return (
    <View style={{ marginTop: 12 }}>
      <Text style={s.h}>Usually busy</Text>
      <Text style={s.sub}>From the last 4 weeks of check-ins</Text>
      {trends.map((t) => (
        <View key={`${t.location_id}-${t.sport}-${t.day_of_week}-${t.hour_of_day}`} style={s.card}>
          <SportBadge sport={t.sport} size={42} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.loc} numberOfLines={1}>{t.location_name}</Text>
            <Text style={s.when}>{trendWhen(t)} · ~{Math.round(Number(t.avg_players))} players</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  h: { color: C.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.4 },
  sub: { color: C.textMuted, fontSize: 13, marginTop: 1, marginBottom: 10 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderColor: C.line, borderWidth: 1.5, borderRadius: 18, padding: 10, marginBottom: 8 },
  loc: { color: C.text, fontSize: 16, fontWeight: '800' },
  when: { color: C.textDim, fontSize: 13, marginTop: 1 },
});
