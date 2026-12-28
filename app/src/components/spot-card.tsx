import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useGameActions } from '@/hooks/use-game-actions';
import { useTrends } from '@/hooks/use-trends';
import { formatStart } from '@/lib/game-time';
import { metersBetween } from '@/lib/geo';
import { openDirections } from '@/lib/share';
import type { Spot } from '@/lib/spots';
import { C, pop, sportWord } from '@/lib/theme';
import type { FeedGame } from '@/lib/types';
import { formatMiles } from '@/lib/units';
import { EtaPicker } from './eta-picker';
import { canCheckIn } from './game-card';
import { Icon } from './icons';
import { Text } from './text';
import { trendWhen } from './trends-list';
import { Button, SportBadge, Sticker } from './ui';

/** The one card on the map: whatever you tapped, or the best game near you. */
export function SpotCard({ spot, now, myId, onChanged, onClose }: {
  spot: Spot; now: number; myId: string | null; onChanged: () => void; onClose?: () => void;
}) {
  const [i, setI] = useState(0);
  const g = spot.games[Math.min(i, spot.games.length - 1)];
  const many = spot.games.length > 1;
  return (
    <View style={s.card}>
      {g ? <GamePeek key={g.id} g={g} now={now} myId={myId} onChanged={onChanged} closable={!!onClose} /> : <CourtPeek spot={spot} />}
      {many ? (
        <View style={s.pager}>
          <Pressable onPress={() => setI((i - 1 + spot.games.length) % spot.games.length)} style={s.page} accessibilityRole="button" accessibilityLabel="Previous game here"><Icon name="left" size={18} width={2.8} /></Pressable>
          <Text style={s.sub}>{Math.min(i, spot.games.length - 1) + 1} of {spot.games.length} here</Text>
          <Pressable onPress={() => setI((i + 1) % spot.games.length)} style={s.page} accessibilityRole="button" accessibilityLabel="Next game here"><Icon name="right" size={18} width={2.8} /></Pressable>
        </View>
      ) : null}
      {onClose ? <Pressable onPress={onClose} style={s.close} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close"><Icon name="x" size={16} width={2.8} /></Pressable> : null}
    </View>
  );
}

function GamePeek({ g, now, myId, onChanged, closable }: { g: FeedGame; now: number; myId: string | null; onChanged: () => void; closable: boolean }) {
  const act = useGameActions(g, onChanged);
  const mine = g.creator_id === myId;
  const inGame = g.my_rsvp === 'confirmed' || g.my_rsvp === 'waitlisted';
  const upcoming = g.status === 'upcoming';
  const dist = formatMiles(g.distance_km);
  const checkIn = () => router.push({ pathname: '/check-in', params: { gameId: g.id } });
  const label = mine ? 'your game' : g.my_rsvp === 'confirmed' ? 'you’re in' : g.my_rsvp === 'waitlisted' ? 'waitlisted' : g.spots_open > 0 ? `need ${g.spots_open}` : 'full';
  return (
    <>
      <Sticker text={label} bg={!mine && !inGame && g.spots_open === 0 ? C.rose : C.accent} tilt={-5} size={16} style={{ position: 'absolute', right: 44, top: -17, zIndex: 1 }} />
      <View style={s.head}>
        <SportBadge sport={g.sport} size={48} />
        <View style={{ flex: 1, minWidth: 0, paddingRight: closable ? 26 : 0 }}>
          <Text style={s.title} numberOfLines={1}>{sportWord(g.sport)} at {g.location_name}</Text>
          <Text style={s.sub} numberOfLines={1}>{upcoming ? formatStart(g.game_start_time) : 'happening now'} · {g.total_players} there{dist ? ` · ${dist}` : ''}</Text>
        </View>
      </View>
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

function CourtPeek({ spot }: { spot: Spot }) {
  const busy = (useTrends('All') ?? []).find((t) => t.location_id === spot.key);
  return (
    <>
      <View style={s.head}>
        <SportBadge sport={spot.court?.sport_types[0] ?? 'Other'} size={48} />
        <View style={{ flex: 1, minWidth: 0, paddingRight: 28 }}>
          <Text style={s.title} numberOfLines={1}>{spot.name}</Text>
          <Text style={s.sub} numberOfLines={1}>{busy ? `usually busy ${trendWhen(busy)}` : 'nothing posted here yet'}</Text>
        </View>
      </View>
      <View style={[s.row, { marginTop: 12 }]}>
        <Button style={{ flex: 2 }} label="Post here" icon="plus" onPress={() => router.push({ pathname: '/post', params: { court: spot.key } })} />
        <Button style={{ flex: 1 }} variant="secondary" label="Details" accessibilityLabel="Court page" onPress={() => router.push({ pathname: '/court/[id]', params: { id: spot.key } })} />
      </View>
    </>
  );
}

/** Shown when there isn't a single game anywhere */
export function QuietCard() {
  const next = (useTrends('All') ?? [])[0];
  return (
    <View style={s.card}>
      <Text style={s.title}>quiet right now</Text>
      <Text style={[s.sub, { marginTop: 2 }]}>{next ? `${next.location_name} is usually busy ${trendWhen(next)}.` : 'Tap a court, or start something.'}</Text>
      <View style={[s.row, { marginTop: 12 }]}><Button style={{ flex: 1 }} icon="plus" label="Post a game" onPress={() => router.push('/post')} /></View>
    </View>
  );
}

/** Which game to feature before anyone taps: live and close first, then the next one up. */
export function pickFeatured(spots: Spot[], here: { lat: number; lng: number }): Spot | null {
  const rank = (s: Spot) => {
    const g = s.games[0];
    const live = g.status === 'live' || g.status === 'check';
    return (live ? 0 : new Date(g.game_start_time).getTime()) + metersBetween(here, s) / 1000;
  };
  return spots.filter((s) => s.games.length).sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderWidth: 2.5, borderColor: C.ink, borderRadius: 24, padding: 14, ...pop(4) },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 19, fontWeight: '800', letterSpacing: -0.5, color: C.text },
  sub: { fontSize: 14, fontWeight: '600', color: C.textDim },
  row: { flexDirection: 'row', gap: 9 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 8, marginBottom: -6 },
  page: { width: 40, height: 36, alignItems: 'center', justifyContent: 'center' },
  close: { position: 'absolute', right: 8, top: 8, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
