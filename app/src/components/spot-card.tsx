import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useGameActions } from '@/hooks/use-game-actions';
import { useTrends } from '@/hooks/use-trends';
import { formatStart } from '@/lib/game-time';
import { openDirections } from '@/lib/share';
import { isLive, type Spot } from '@/lib/spots';
import { C, sportWord } from '@/lib/theme';
import type { FeedGame } from '@/lib/types';
import { formatMiles } from '@/lib/units';
import { EtaPicker } from './eta-picker';
import { canCheckIn } from './game-card';
import { Icon } from './icons';
import { Text } from './text';
import { trendWhen } from './trends-list';
import { Button, SportBadge, Tag } from './ui';

/** What the sheet shows when you tap a court: the game there, or a way to start one. */
export function SpotCard({ spot, km, now, myId, onChanged, onClose }: {
  spot: Spot; km: number | null; now: number; myId: string | null; onChanged: () => void; onClose: () => void;
}) {
  const [i, setI] = useState(0);
  const g = spot.games[Math.min(i, spot.games.length - 1)];
  const many = spot.games.length > 1;
  return (
    <View>
      {g ? <GamePeek key={g.id} g={g} now={now} myId={myId} onChanged={onChanged} km={km} /> : <CourtPeek spot={spot} km={km} />}
      {many ? (
        <View style={s.pager}>
          <Pressable onPress={() => setI((i - 1 + spot.games.length) % spot.games.length)} style={s.page} accessibilityRole="button" accessibilityLabel="Previous game here"><Icon name="left" size={18} width={2.8} /></Pressable>
          <Text style={s.sub}>{Math.min(i, spot.games.length - 1) + 1} of {spot.games.length} here</Text>
          <Pressable onPress={() => setI((i + 1) % spot.games.length)} style={s.page} accessibilityRole="button" accessibilityLabel="Next game here"><Icon name="right" size={18} width={2.8} /></Pressable>
        </View>
      ) : null}
      <Pressable onPress={onClose} style={s.close} accessibilityRole="button" accessibilityLabel="Close, back to the list"><Icon name="x" size={18} width={2.4} /></Pressable>
    </View>
  );
}

function GamePeek({ g, now, myId, onChanged, km }: { g: FeedGame; now: number; myId: string | null; onChanged: () => void; km: number | null }) {
  const act = useGameActions(g, onChanged);
  const mine = g.creator_id === myId;
  const inGame = g.my_rsvp === 'confirmed' || g.my_rsvp === 'waitlisted';
  const upcoming = g.status === 'upcoming';
  const dist = formatMiles(km);
  const checkIn = () => router.push({ pathname: '/check-in', params: { gameId: g.id } });
  const label = mine ? 'your game' : g.my_rsvp === 'confirmed' ? 'you’re in' : g.my_rsvp === 'waitlisted' ? 'waitlisted' : g.spots_open > 0 ? `need ${g.spots_open}` : 'full';
  return (
    <>
      <View style={s.head}>
        <SportBadge sport={g.sport} size={48} on={isLive(g)} />
        <View style={{ flex: 1, minWidth: 0, paddingRight: 30 }}>
          <Text style={s.title} numberOfLines={1}>{sportWord(g.sport)} at {g.location_name}</Text>
          <Text style={s.sub} numberOfLines={1}>{upcoming ? formatStart(g.game_start_time) : 'On now'} · {g.total_players} there{dist ? ` · ${dist}` : ''}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', marginTop: 10 }}><Tag text={label} tone={!mine && !inGame && g.spots_open === 0 ? 'rose' : 'lime'} /></View>
      <View style={{ marginTop: 12 }}>
        {act.askEta ? <EtaPicker onPick={act.join} onCancel={() => act.setAskEta(false)} /> : (
          <View style={s.row}>
            {!mine && !inGame ? <Button style={{ flex: 2 }} label={g.spots_open > 0 ? (upcoming ? 'I’m down' : 'I’m in') : 'Join waitlist'} loading={act.busy === 'join'} onPress={act.tapIn} />
              : canCheckIn(g, now) ? <Button style={{ flex: 2 }} icon="pin" label="Check in" onPress={checkIn} />
              : <Button style={{ flex: 2 }} icon="share" label="Share" onPress={act.share} />}
            <Button style={{ width: 52, paddingHorizontal: 0 }} variant="secondary" icon="directions" label="" accessibilityLabel="Directions" onPress={() => openDirections(g.location_lat, g.location_lng, g.location_name)} />
            <Button style={{ flex: 1.2, paddingHorizontal: 6 }} variant="secondary" label="Details" onPress={() => router.push({ pathname: '/game/[id]', params: { id: g.id } })} />
          </View>
        )}
      </View>
    </>
  );
}

function CourtPeek({ spot, km }: { spot: Spot; km: number | null }) {
  const busy = (useTrends('All') ?? []).find((t) => t.location_id === spot.key);
  return (
    <>
      <View style={s.head}>
        <SportBadge sport={spot.court?.sport_types[0] ?? 'Other'} size={48} />
        <View style={{ flex: 1, minWidth: 0, paddingRight: 30 }}>
          <Text style={s.title} numberOfLines={1}>{spot.name}</Text>
          <Text style={s.sub} numberOfLines={1}>{busy ? `Usually busy ${trendWhen(busy)}` : 'Nothing posted here yet'}{km == null ? '' : ` · ${formatMiles(km)}`}</Text>
        </View>
      </View>
      <View style={[s.row, { marginTop: 12 }]}>
        <Button style={{ flex: 1 }} label="Start a game here" icon="plus" onPress={() => router.push({ pathname: '/post', params: { court: spot.key } })} />
        <Button style={{ width: 104 }} variant="secondary" label="Details" accessibilityLabel="Court page" onPress={() => router.push({ pathname: '/court/[id]', params: { id: spot.key } })} />
      </View>
    </>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 19, fontWeight: '700', letterSpacing: -0.4, color: C.text },
  sub: { fontSize: 14, color: C.textDim },
  row: { flexDirection: 'row', gap: 9 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 8, marginBottom: -4 },
  page: { width: 40, height: 36, alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', right: -10, top: -8, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
