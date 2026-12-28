import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { GameCard } from '@/components/game-card';
import { Text } from '@/components/text';
import { TrendsList } from '@/components/trends-list';
import { Button, SportBadge, Title } from '@/components/ui';
import { NotHere } from '@/components/not-here';
import { useFeed } from '@/hooks/use-feed';
import { useUserId } from '@/hooks/use-session';
import { alert } from '@/lib/alert';
import { courtUrl, openDirections, shareLink } from '@/lib/share';
import { supabase } from '@/lib/supabase';
import { AREAS } from '@/lib/areas';
import { C } from '@/lib/theme';
import type { Location } from '@/lib/types';

/**
 * One court's page — what a QR sign at the court would open:
 * who's playing here now, when it's usually busy, and one tap to post a game here.
 */
export default function CourtPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const myId = useUserId();
  const [court, setCourt] = useState<Location | null | undefined>(undefined);
  // Ask for games around the COURT, so a shared link works from another town too
  const { games, now, reload } = useFeed(court ?? AREAS[0], 'All');

  useEffect(() => {
    if (!myId) return;
    supabase.from('locations').select('id, name, lat, lng, sport_types, is_indoor').eq('id', id).maybeSingle()
      .then(({ data }) => setCourt((data as Location | null) ?? null));
  }, [id, myId]);

  const here = games.filter((g) => g.location_id === id).map((g) => ({ ...g, distance_km: null }));
  if (court === null) return <NotHere title="Court not found" />;
  if (!court) return null;

  const share = async () => {
    const r = await shareLink({ title: court.name, text: `Who’s playing at ${court.name}?`, url: courtUrl(court.id) });
    if (r === 'copied') alert('Link copied');
  };

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={s.wrap}>
      <Stack.Screen options={{ title: court.name }} />
      <Title>{court.name}</Title>
      <View style={s.sports}>
        {court.sport_types.map((x) => <SportBadge key={x} sport={x} size={38} />)}
        <Text style={s.sub}>{court.sport_types.join(', ')}{court.is_indoor ? ' · indoor' : ''}</Text>
      </View>
      <View style={s.row}>
        <Button style={{ flex: 1 }} icon="plus" label="Start a game here" onPress={() => router.push({ pathname: '/post', params: { court: court.id } })} />
      </View>
      <View style={s.row}>
        <Button style={{ flex: 1 }} variant="secondary" label="Directions" onPress={() => openDirections(court.lat, court.lng, court.name)} />
        <Button style={{ flex: 1 }} variant="secondary" label="Share court" onPress={share} />
      </View>

      <Text style={s.h}>{here.length ? 'Happening here' : 'Nothing posted here right now'}</Text>
      {here.map((g) => <GameCard key={g.id} game={g} now={now} myId={myId} onChanged={reload} />)}
      <TrendsList sport="All" locationId={court.id} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  wrap: { padding: 16, paddingBottom: 40, maxWidth: 640, width: '100%', alignSelf: 'center' },
  sports: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, marginBottom: 18 },
  sub: { color: C.textDim, fontSize: 15, fontWeight: '600', flex: 1, marginLeft: 4 },
  row: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  h: { color: C.text, fontSize: 20, fontWeight: '800', letterSpacing: -0.4, marginTop: 14, marginBottom: 24 },
});
