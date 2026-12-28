import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useGameActions } from '@/hooks/use-game-actions';
import { formatStart, timerBar } from '@/lib/game-time';
import { openDirections } from '@/lib/share';
import { C, pop, sportColor, sportWord } from '@/lib/theme';
import type { FeedGame } from '@/lib/types';
import { formatMiles } from '@/lib/units';
import { EtaPicker } from './eta-picker';
import { PlayersList } from './players-list';
import { Text } from './text';
import { Button, SportBadge, Sticker, Tag } from './ui';

const isActive = (g: FeedGame) => g.status === 'upcoming' || g.status === 'live' || g.status === 'check';
export const canCheckIn = (g: FeedGame, now: number) =>
  isActive(g) && (g.status !== 'upcoming' || new Date(g.game_start_time).getTime() - now < 30 * 60_000);

/** "7:00" over "PM · today" for the little time tile */
function timeTile(iso: string) {
  const d = new Date(iso);
  const [time, half] = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).split(' ');
  return { time: time.replace(':00', ''), half: half ?? '', day: formatStart(iso).split(' ')[0] };
}

export function GameCard({ game: g, now, myId, onChanged, defaultOpen = false, onGamePage = false, fromCampus = false }: {
  game: FeedGame; now: number; myId: string | null; onChanged: () => void; defaultOpen?: boolean; onGamePage?: boolean;
  /** No location permission → distances are measured from OSU, so say so */
  fromCampus?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const act = useGameActions(g, onChanged);
  const mine = g.creator_id === myId;
  const active = isActive(g);
  const inGame = g.my_rsvp === 'confirmed' || g.my_rsvp === 'waitlisted';
  const upcoming = g.status === 'upcoming';
  const dist = formatMiles(g.distance_km);
  const miles = dist && fromCampus ? `${dist} from campus` : dist ? `${dist} away` : null;
  const need = g.spots_open > 0 ? `need ${g.spots_open}` : 'full';
  const toggle = onGamePage ? undefined : () => setOpen(!open);

  // Games that haven't started stay small until you tap them
  if (upcoming && !open) {
    const t = timeTile(g.game_start_time);
    return (
      <Pressable onPress={toggle} style={s.row} accessibilityRole="button" accessibilityState={{ expanded: false }}
        accessibilityLabel={`${g.sport} at ${g.location_name}, ${formatStart(g.game_start_time)}, ${need}`}>
        <View style={[s.tile, { backgroundColor: sportColor(g.sport) }]}>
          <Text style={s.tileTime} numberOfLines={1}>{t.time}</Text>
          <Text style={s.tileHalf}>{t.half}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={s.rowTitle} numberOfLines={1}>{g.sport}</Text>
          <Text style={s.rowSub} numberOfLines={1}>{g.location_name}</Text>
          <Text style={s.rowSub} numberOfLines={1}>{t.day}{dist ? ` · ${dist}` : ''}</Text>
        </View>
        <Text style={s.rowNeed}>{mine ? 'yours' : g.my_rsvp === 'confirmed' ? 'you’re in' : need}</Text>
      </Pressable>
    );
  }

  const status = {
    upcoming: { text: formatStart(g.game_start_time), tone: 'yellow' as const },
    live: { text: '● happening now', tone: 'green' as const },
    check: { text: 'still going?', tone: 'yellow' as const },
    ended: { text: 'ended', tone: 'neutral' as const },
    cancelled: { text: 'cancelled', tone: 'neutral' as const },
  }[g.status];
  const bar = active ? timerBar(g, now) : null;
  const head = (
    <>
      <SportBadge sport={g.sport} size={onGamePage ? 56 : 48} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[s.title, onGamePage && { fontSize: 28, lineHeight: 29, letterSpacing: -1 }]}>{sportWord(g.sport)} at {g.location_name}</Text>
        {miles ? <Text style={s.sub}>{miles}</Text> : null}
      </View>
    </>
  );

  return (
    <View style={[s.card, onGamePage && { backgroundColor: sportColor(g.sport) }, !active && { backgroundColor: C.cardAlt }]}>
      {active ? <Sticker text={g.spots_open > 0 ? `${need}!` : 'full'} bg={g.spots_open > 0 ? C.accent : C.rose} tilt={-6} size={18} style={s.need} /> : null}
      {toggle ? (
        <Pressable onPress={toggle} style={s.head} accessibilityRole="button" accessibilityState={{ expanded: open }}
          accessibilityLabel={`${g.sport} at ${g.location_name}. ${open ? 'Show less' : 'Show more'}`}>{head}</Pressable>
      ) : <View style={s.head}>{head}</View>}

      <View style={s.tags}>
        <Tag text={status.text} tone={status.tone} />
        <Tag text={`${g.total_players} there`} />
        {g.current_rsvps > 0 ? <Tag text={`${g.current_rsvps} joined`} /> : null}
        {g.skill_level !== 'Any' ? <Tag text={g.skill_level.toLowerCase()} /> : null}
        {g.is_verified ? <Tag text="✓ verified" tone="green" /> : null}
        {g.checkin_count >= 3 ? <Tag text={`${g.checkin_count} check-ins`} /> : null}
        {g.friend_involved ? <Tag text="crew’s in" tone="pink" /> : null}
        {g.my_rsvp === 'confirmed' ? <Tag text="you’re in" tone="lime" /> : null}
        {g.my_rsvp === 'waitlisted' ? <Tag text="waitlisted" tone="yellow" /> : null}
      </View>

      <Text style={s.note}>“{g.note}”</Text>
      {g.extend_reason ? <Text style={s.small}>Extended: {g.extend_reason}</Text> : null}

      {bar ? (
        <View style={s.barRow}>
          <View style={s.track}><View style={{ width: `${Math.round(bar.pct * 100)}%`, height: '100%', backgroundColor: bar.color }} /></View>
          <Text style={s.small}>{bar.label}</Text>
        </View>
      ) : null}

      {active ? (
        <View style={{ marginTop: 14 }}>
          {act.askEta ? <EtaPicker onPick={act.join} onCancel={() => act.setAskEta(false)} /> : (
            <View style={s.actions}>
              {!mine && !inGame ? <Button style={{ flexGrow: 2, flexBasis: 150 }} label={g.spots_open > 0 ? (upcoming ? 'I’m down' : 'I’m in') : 'Join waitlist'} loading={act.busy === 'join'} onPress={act.tapIn} /> : null}
              {(mine || inGame) && canCheckIn(g, now) ? <Button style={{ flexGrow: 2, flexBasis: 150 }} icon="pin" label="Check in" onPress={() => router.push({ pathname: '/check-in', params: { gameId: g.id } })} /> : null}
              <Button style={s.half} variant="secondary" label="Directions" onPress={() => openDirections(g.location_lat, g.location_lng, g.location_name)} />
              {open ? (
                <>
                  <Button style={s.half} variant="secondary" icon="share" label="Share link" onPress={act.share} />
                  <Button style={s.half} variant="secondary" icon="invite" label="Invite crew" onPress={() => router.push({ pathname: '/invite', params: { gameId: g.id } })} />
                  {!mine && !inGame && canCheckIn(g, now) ? <Button style={s.half} variant="secondary" icon="pin" label="Check in" onPress={() => router.push({ pathname: '/check-in', params: { gameId: g.id } })} /> : null}
                  {!mine && inGame && !upcoming ? <Button style={s.half} variant="secondary" icon="clock" label="Update ETA" onPress={() => act.setAskEta(true)} /> : null}
                  {!mine && inGame ? <Button style={s.half} variant="danger" label="Leave" loading={act.busy === 'leave'} onPress={act.leave} /> : null}
                  {mine ? <Button style={s.half} variant="danger" label={upcoming ? 'Cancel game' : 'End game'} loading={act.busy === 'end'} onPress={act.end} /> : null}
                </>
              ) : null}
            </View>
          )}
        </View>
      ) : <Text style={[s.small, { marginTop: 12 }]}>This game is over.</Text>}

      {open ? (
        <>
          <PlayersList gameId={g.id} gameStatus={g.status} now={now} myId={myId}
            version={`${g.current_rsvps}-${g.checkin_count}-${g.status}-${act.bump}`} />
          <View style={s.footer}>
            {!onGamePage ? <FootLink text="game page" onPress={() => router.push({ pathname: '/game/[id]', params: { id: g.id } })} /> : null}
            {g.location_id ? <FootLink text="court page" onPress={() => router.push({ pathname: '/court/[id]', params: { id: g.location_id! } })} /> : null}
            {!mine ? <FootLink text="report" onPress={() => router.push({ pathname: '/report', params: { gameId: g.id, userId: g.creator_id } })} /> : null}
          </View>
        </>
      ) : null}
      {!onGamePage ? (
        <Pressable onPress={toggle} hitSlop={6} style={{ alignSelf: 'center', marginTop: 10, paddingHorizontal: 16, paddingVertical: 4 }} accessibilityRole="button">
          <Text style={s.link}>{open ? 'show less' : 'show more'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const FootLink = ({ text, onPress }: { text: string; onPress: () => void }) => (
  <Pressable onPress={onPress} hitSlop={10} accessibilityRole="link" style={{ paddingVertical: 6 }}><Text style={s.link}>{text}</Text></Pressable>
);

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 22, borderWidth: 2.5, borderColor: C.ink, padding: 16, marginBottom: 22, ...pop(5) },
  need: { position: 'absolute', right: 14, top: -17, zIndex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { color: C.text, fontSize: 21, lineHeight: 23, fontWeight: '800', letterSpacing: -0.6 },
  sub: { color: C.textDim, fontSize: 14, fontWeight: '600', marginTop: 3 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12 },
  note: { color: C.text, fontSize: 16, lineHeight: 22, fontWeight: '500', marginTop: 12 },
  small: { color: C.textDim, fontSize: 13, fontWeight: '600' },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  track: { flex: 1, height: 12, borderRadius: 6, borderWidth: 2, borderColor: C.ink, backgroundColor: C.card, overflow: 'hidden' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  half: { flexGrow: 1, flexBasis: 120 },
  footer: { flexDirection: 'row', justifyContent: 'center', gap: 22, marginTop: 8 },
  link: { color: C.textDim, fontSize: 14, fontWeight: '600', textDecorationLine: 'underline' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderWidth: 2, borderColor: C.ink, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 10 },
  tile: { width: 54, height: 54, borderRadius: 14, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  tileTime: { fontSize: 17, lineHeight: 19, fontWeight: '800', letterSpacing: -0.6, color: C.ink },
  tileHalf: { fontSize: 11, fontWeight: '800', color: C.ink },
  rowTitle: { fontSize: 17, fontWeight: '800', letterSpacing: -0.3, color: C.text },
  rowSub: { fontSize: 13, lineHeight: 17, color: C.textDim, marginTop: 1 },
  rowNeed: { fontSize: 15, fontWeight: '800', color: C.text },
});
