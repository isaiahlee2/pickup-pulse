import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { GameCard } from '@/components/game-card';
import { HomeScreenHint } from '@/components/home-screen-hint';
import { MAP_AVAILABLE, MapCanvas } from '@/components/map-canvas';
import { pickFeatured, QuietCard, SpotCard } from '@/components/spot-card';
import { StillGoingSheet } from '@/components/still-going-sheet';
import { Text } from '@/components/text';
import { TrendsList } from '@/components/trends-list';
import { Button, Empty, IconButton, Pill, Sticker, TabFooter, Title } from '@/components/ui';
import { useFeed } from '@/hooks/use-feed';
import { useApproxLocation } from '@/hooks/use-location';
import { useLocations } from '@/hooks/use-locations';
import { useUserId } from '@/hooks/use-session';
import { useUnreadCount } from '@/hooks/use-unread';
import { alert } from '@/lib/alert';
import { metersBetween } from '@/lib/geo';
import { buildSpots, inWindow, type When } from '@/lib/spots';
import { C, OSU, pop, SPORTS, TAB_SPACE } from '@/lib/theme';
import type { FeedGame } from '@/lib/types';

/** What people see first. Change to 'list' to open on the list instead. */
const DEFAULT_VIEW: View_ = 'map';
type View_ = 'map' | 'list';
const VIEW_KEY = 'pp_home_view';

function savedView(): View_ {
  if (!MAP_AVAILABLE) return 'list';
  try { return (window.localStorage.getItem(VIEW_KEY) as View_ | null) ?? DEFAULT_VIEW; } catch { return DEFAULT_VIEW; }
}

const isLive = (g: FeedGame) => g.status === 'live' || g.status === 'check';

export default function Home() {
  const [view, setView] = useState<View_>(savedView);
  const [sport, setSport] = useState('All');
  const [when, setWhen] = useState<When>('all');
  const [filters, setFilters] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [recenter, setRecenter] = useState(0);
  const [mapFailed, setMapFailed] = useState(false);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  const { coords, permission, refresh } = useApproxLocation();
  const located = permission === 'granted';
  const { games, loading, error, now, reload } = useFeed(coords, sport);
  const courts = useLocations();
  const myId = useUserId();
  const unread = useUnreadCount();

  // One of MY games is waiting on "still going?" → pop the sheet
  const needsAnswer: FeedGame | null = useMemo(
    () => games.find((g) => g.creator_id === myId && g.status === 'check' && g.id !== dismissed) ?? null,
    [games, myId, dismissed]);

  const live = games.filter(isLive).length;
  const spots = useMemo(() => buildSpots(games, courts.filter((c) => sport === 'All' || c.sport_types.includes(sport))), [games, courts, sport]);
  // Someone opening this from out of town should still land on the courts
  const nearCampus = located && metersBetween(coords, OSU) < 25_000;
  const here = nearCampus ? coords : OSU;
  const chosen = spots.find((s) => s.key === picked) ?? null;
  const featured = chosen ?? pickFeatured(spots.map((s) => ({ ...s, games: s.games.filter((g) => inWindow(g, when, now)) })), here);

  function show(v: View_) {
    setView(v);
    try { window.localStorage.setItem(VIEW_KEY, v); } catch { /* private window — fine */ }
  }

  async function askForLocation() {
    const ok = await refresh().catch(() => false);
    if (ok) { setRecenter((n) => n + 1); return; }
    // Browsers don't re-ask once someone has said no — point them to the setting instead
    alert('Location is off', Platform.OS === 'web'
      ? 'Allow location for this site in your browser settings (on iPhone: Settings → Privacy & Security → Location Services → Safari Websites), then reload.'
      : 'Turn on location for Pickup Pulse in your phone’s Settings.');
  }

  const sheet = <StillGoingSheet key={needsAnswer?.id ?? 'none'} game={needsAnswer} onDone={() => { if (needsAnswer) setDismissed(needsAnswer.id); reload(); }} />;
  const bell = <IconButton icon="bell" label={unread ? `Inbox, ${unread} unread` : 'Inbox'} badge={unread} onPress={() => router.push('/inbox')} />;
  const sportPills = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 6, gap: 8 }}>
      {['All', ...SPORTS, 'Other'].map((sp) => (
        <Pill key={sp} label={sp} sport={sp === 'All' ? undefined : sp} active={sport === sp} onPress={() => { setSport(sp); setPicked(null); }} />
      ))}
    </ScrollView>
  );

  if (view === 'map' && !mapFailed) {
    const day2 = new Date(now + 2 * 86_400_000).toLocaleDateString('en-US', { weekday: 'short' }).toLowerCase();
    const whens: [When, string][] = [['all', 'all'], ['now', 'now'], ['today', 'today'], ['tomorrow', 'tmrw'], ['day2', day2]];
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, overflow: 'hidden' }}>
        <MapCanvas spots={spots} when={when} now={now} me={located ? coords : null} center={here} selected={picked} recenter={recenter}
          onSelect={setPicked} onFail={() => setMapFailed(true)} />

        <View style={[s.top, { paddingTop: insets.top + 12 }]} pointerEvents="box-none">
          <View style={s.topRow} pointerEvents="box-none">
            <View style={s.brandPill}>
              <Text style={s.brandText}>pickup pulse</Text>
              <View style={[s.live, !live && { backgroundColor: C.cardAlt }]}><Text style={{ fontSize: 13, fontWeight: '800', color: C.ink }}>{live} live</Text></View>
            </View>
            {bell}
          </View>
          <View style={s.whenRow} accessibilityRole="radiogroup">
            {whens.map(([id, text]) => (
              <Pressable key={id} onPress={() => { setWhen(id); setPicked(null); }} style={[s.when, when === id && { backgroundColor: C.accent, borderColor: C.ink }]}
                accessibilityRole="radio" accessibilityState={{ checked: when === id }} hitSlop={{ top: 6, bottom: 6 }}>
                <Text style={{ fontSize: 14, fontWeight: when === id ? '800' : '700', color: C.ink }}>{text}</Text>
              </Pressable>
            ))}
          </View>
          {filters ? sportPills : null}
        </View>

        <View style={[s.bottom, { bottom: insets.bottom + 92 }]} pointerEvents="box-none">
          <View style={s.tools} pointerEvents="box-none">
            <Text style={s.credit} onPress={() => { Linking.openURL('https://www.openstreetmap.org/copyright'); }}>© OpenStreetMap · OpenFreeMap</Text>
            <View style={{ gap: 10 }}>
              <IconButton icon="filter" size={46} label={sport === 'All' ? 'Filter by sport' : `Filter by sport, showing ${sport}`} bg={filters || sport !== 'All' ? C.accent : C.card} onPress={() => setFilters(!filters)} />
              <IconButton icon="list" size={46} label="Show as a list" onPress={() => show('list')} />
              <IconButton icon="locate" size={46} label="Center on me" onPress={askForLocation} />
            </View>
          </View>
          {error ? <Text style={s.error}>{error}</Text> : null}
          {featured ? <SpotCard key={featured.key} spot={featured} now={now} myId={myId} onChanged={reload} onClose={chosen ? () => setPicked(null) : undefined} />
            : loading ? null : <QuietCard />}
        </View>
        {sheet}
      </View>
    );
  }

  const later = games.filter((g) => !isLive(g));
  const rows: (FeedGame | string)[] = [...games.filter(isLive), ...(later.length ? ['coming up', ...later] : [])];
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <FlatList
        data={rows}
        keyExtractor={(r) => (typeof r === 'string' ? r : r.id)}
        contentContainerStyle={{ paddingBottom: TAB_SPACE + insets.bottom, maxWidth: 640, width: '100%', alignSelf: 'center' }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} tintColor={C.ink} />}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: 16 }}>
            {typeof item === 'string' ? <Text style={s.section}>{item}</Text>
              : <GameCard game={item} now={now} myId={myId} onChanged={reload} fromCampus={!located} />}
          </View>
        )}
        ListHeaderComponent={
          <View>
            <View style={s.header}>
              <View>
                <Title>{'pickup\npulse'}</Title>
                <Sticker text={live ? `${live} live now` : 'near OSU'} tilt={7} size={13} style={{ position: 'absolute', left: 104, top: -5 }} />
              </View>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                {MAP_AVAILABLE && !mapFailed ? <IconButton icon="map" label="Show the map" onPress={() => show('map')} /> : null}
                {bell}
              </View>
            </View>
            {sportPills}
            <HomeScreenHint />
            {mapFailed ? <Text style={s.notice}>The map couldn’t load on this device, so here’s the list.</Text> : null}
            {!located && permission !== 'unknown' ? (
              <Pressable onPress={askForLocation} style={{ paddingHorizontal: 18, paddingVertical: 8 }} accessibilityRole="button">
                <Text style={{ color: C.textDim, fontSize: 14 }}>Distances are from campus. <Text style={{ fontWeight: '800', textDecorationLine: 'underline', color: C.text }}>Use my location</Text></Text>
              </Pressable>
            ) : null}
            {error ? <Text style={[s.error, { marginHorizontal: 16 }]}>{error}</Text> : null}
            <View style={{ height: 22 }} />
          </View>
        }
        ListEmptyComponent={loading ? null : (
          <View style={{ paddingHorizontal: 16 }}>
            <Empty icon="map" title={`no ${sport === 'All' ? '' : `${sport.toLowerCase()} `}games right now`} sub="Post one, up to 2 days out." />
            <Button label="Post a game" icon="plus" onPress={() => router.push('/post')} />
            <View style={{ height: 14 }} />
            <TrendsList sport={sport} />
          </View>
        )}
      />
      <TabFooter />
      {sheet}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, gap: 10 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 },
  brandPill: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingLeft: 16, paddingRight: 10, borderRadius: 24, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.card, ...pop(3) },
  brandText: { fontSize: 19, fontWeight: '800', letterSpacing: -0.7, color: C.ink },
  live: { backgroundColor: C.accent, borderWidth: 2, borderColor: C.ink, borderRadius: 99, paddingHorizontal: 8, paddingVertical: 1 },
  whenRow: { flexDirection: 'row', alignSelf: 'flex-start', marginLeft: 16, padding: 3, borderRadius: 20, borderWidth: 2, borderColor: C.ink, backgroundColor: C.card },
  when: { height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  bottom: { position: 'absolute', left: 14, right: 14, maxWidth: 480, marginHorizontal: 'auto', gap: 24 },
  tools: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  credit: { fontSize: 11, color: C.textDim, backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1, overflow: 'hidden' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 18, paddingTop: 16, paddingBottom: 12 },
  section: { fontSize: 21, fontWeight: '800', letterSpacing: -0.5, color: C.text, marginTop: 4, marginBottom: 10 },
  notice: { fontSize: 14, color: C.textDim, paddingHorizontal: 18, paddingTop: 8 },
  error: { color: C.ink, fontWeight: '600', backgroundColor: C.rose, borderWidth: 2, borderColor: C.ink, padding: 12, borderRadius: 14 },
});
