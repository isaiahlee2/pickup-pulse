import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Linking, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AreaMenu, AreaPrompt } from '@/components/area-picker';
import { HomeScreenHint } from '@/components/home-screen-hint';
import { HomeSheet, type Stops } from '@/components/home-sheet';
import { Icon } from '@/components/icons';
import { MAP_AVAILABLE, MapCanvas } from '@/components/map-canvas';
import { SpotCard } from '@/components/spot-card';
import { SpotRow } from '@/components/spot-row';
import { StillGoingSheet } from '@/components/still-going-sheet';
import { Text } from '@/components/text';
import { Button, IconButton, Pill } from '@/components/ui';
import { pickArea, useArea } from '@/hooks/use-area';
import { useFeed } from '@/hooks/use-feed';
import { useLocations } from '@/hooks/use-locations';
import { useUserId } from '@/hooks/use-session';
import { useTrends } from '@/hooks/use-trends';
import { useUnreadCount } from '@/hooks/use-unread';
import { alert } from '@/lib/alert';
import { AREA_KM } from '@/lib/areas';
import { metersBetween } from '@/lib/geo';
import { buildSpots, sortSpots } from '@/lib/spots';
import { BORDER, C, lift, SPORTS } from '@/lib/theme';
import type { FeedGame } from '@/lib/types';

const PANEL = 400;       // on a laptop the list sits beside the map instead of over it
const COURT_OPEN = 210;  // sheet height with one court open

/** Map on top, courts near you underneath. */
export default function Home() {
  const [sport, setSport] = useState('All');
  const [picked, setPicked] = useState<string | null>(null);
  const [stop, setStop] = useState<0 | 1 | 2>(1);
  const [menu, setMenu] = useState(false);
  const [recenter, setRecenter] = useState(0);
  const [mapFailed, setMapFailed] = useState(false);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const [box, setBox] = useState({ w: win.width, h: win.height - 62 });

  const { area, here, nearMe, me, permission, refresh } = useArea();
  const { games, loading, error, now, reload } = useFeed(here, sport);
  const courts = useLocations();
  const trends = useTrends(sport);
  const myId = useUserId();
  const unread = useUnreadCount();

  // Give the browser a moment to answer before asking "where do you play?"
  const [patient, setPatient] = useState(true);
  useEffect(() => { const t = setTimeout(() => setPatient(false), 1200); return () => clearTimeout(t); }, []);

  // One of MY games is waiting on "still going?" → pop the sheet
  const needsAnswer: FeedGame | null = useMemo(
    () => games.find((g) => g.creator_id === myId && g.status === 'check' && g.id !== dismissed) ?? null,
    [games, myId, dismissed]);

  const areaId = area?.id;
  const spots = useMemo(() => {
    const local = courts.filter((c) => (sport === 'All' || c.sport_types.includes(sport)) && area && metersBetween(area, c) < AREA_KM * 1000);
    return sortSpots(buildSpots(games, local), here);
  }, [games, courts, sport, areaId, here.lat, here.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  const chosen = spots.find((s) => s.key === picked) ?? null;

  function choose(key: string | null) {
    setPicked(key); setMenu(false);
    if (key) setStop(1);   // make sure there's map showing to see it on
  }
  function switchArea(id: string) { pickArea(id); choose(null); setSport('All'); }

  async function nearMePressed() {
    choose(null);
    if (me) { pickArea(null); setRecenter((n) => n + 1); }
    const ok = await refresh().catch(() => false);
    if (ok) { pickArea(null); if (!me) setRecenter((n) => n + 1); return; }
    if (me) return;
    // Browsers don't re-ask once someone has said no — point them to the setting instead
    alert('Location is off', Platform.OS === 'web'
      ? 'Allow location for this site in your browser settings (on iPhone: Settings → Privacy & Security → Location Services → Safari Websites), then reload.'
      : 'Turn on location for Pickup Pulse in your phone’s Settings.');
  }

  const hasMap = MAP_AVAILABLE && !mapFailed;
  const wide = hasMap && box.w >= 820;
  const stops: Stops = [138, Math.round(Math.max(270, box.h * 0.54)), Math.max(300, box.h - insets.top - 76)];
  const covered = wide ? 0 : chosen ? COURT_OPEN : stops[Math.min(stop, 1)];

  const header = chosen ? null : (
    <View>
      <View style={s.head}>
        <Text style={s.title} accessibilityRole="header" numberOfLines={1}>{nearMe ? 'Near you' : area?.name ?? ' '}</Text>
        <Button label="Start a game" icon="plus" style={{ minHeight: 44, paddingHorizontal: 16 }} onPress={() => router.push('/post')} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 7 }} style={{ flexGrow: 0, marginBottom: 8 }}>
        {['All', ...SPORTS, 'Other'].map((sp) => <Pill key={sp} label={sp} active={sport === sp} onPress={() => setSport(sp)} />)}
      </ScrollView>
    </View>
  );
  const body = chosen ? (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
      <SpotCard key={chosen.key} spot={chosen} km={nearMe ? chosen.km : null} now={now} myId={myId} onChanged={reload} onClose={() => choose(null)} />
    </ScrollView>
  ) : (
    <FlatList
      data={area ? spots : []}
      keyExtractor={(x) => x.key}
      refreshControl={<RefreshControl refreshing={false} onRefresh={reload} tintColor={C.ink} />}
      renderItem={({ item }) => (
        <SpotRow spot={item} km={nearMe ? item.km : null} sport={sport} myId={myId} trend={trends?.find((t) => t.location_id === item.key)}
          onPress={() => (hasMap ? choose(item.key) : item.games[0] ? router.push({ pathname: '/game/[id]', params: { id: item.games[0].id } }) : router.push({ pathname: '/court/[id]', params: { id: item.key } }))} />
      )}
      ListHeaderComponent={error ? <Text style={s.error}>{error}</Text> : null}
      ListEmptyComponent={loading || !area ? null : (
        <Text style={s.empty}>{sport === 'All' ? 'No courts here yet.' : `No ${sport.toLowerCase()} ${sport === 'Other' ? 'games' : 'courts'} here yet. Start a game and it shows up for everyone nearby.`}</Text>
      )}
      ListFooterComponent={<View style={{ paddingTop: 8, paddingBottom: 12 }}><HomeScreenHint /></View>}
    />
  );
  const credit = <Text style={s.credit} numberOfLines={1} onPress={() => { Linking.openURL('https://www.openstreetmap.org/copyright'); }}>© OpenStreetMap · OpenFreeMap</Text>;
  const top = (
    <View style={[s.top, { paddingTop: insets.top + 14 }, wide && { left: PANEL }]} pointerEvents="box-none">
      {area ? <AreaMenu current={area.id} open={menu} onToggle={() => setMenu(!menu)} onPick={switchArea} /> : <Text style={s.brand}>pickup pulse</Text>}
      {area ? <IconButton icon="bell" size={46} label={unread ? `Inbox, ${unread} unread` : 'Inbox'} badge={unread} onPress={() => router.push('/inbox')} /> : credit}
    </View>
  );
  const nearMeButton = (
    <Pressable onPress={nearMePressed} style={({ pressed }) => [s.near, pressed && { backgroundColor: C.soft }]} accessibilityRole="button" accessibilityLabel="Near me">
      <Icon name="directions" size={18} />
      <Text style={{ fontSize: 15, fontWeight: '600', color: C.ink }}>Near me</Text>
    </Pressable>
  );
  const prompt = area || (permission === 'unknown' && patient) ? null
    : <AreaPrompt reason={me ? 'far' : permission === 'unknown' || permission === 'granted' ? 'finding' : 'off'} onLocate={nearMePressed} onPick={switchArea} />;

  return (
    <View style={{ flex: 1, backgroundColor: hasMap ? C.bg : C.card, overflow: 'hidden' }}
      onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setBox({ w, h }); }}>
      {hasMap ? (
        <MapCanvas spots={area ? spots : []} now={now} me={me} center={here} zoom={area?.zoom ?? 12} selected={picked} recenter={recenter}
          pad={{ top: 80, bottom: covered + 10, left: wide ? PANEL + 20 : 20 }} onSelect={choose} onFail={() => setMapFailed(true)} />
      ) : null}
      {!hasMap ? (
        <View style={{ flex: 1, paddingTop: insets.top + 76, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
          {mapFailed ? <Text style={s.notice}>The map couldn’t load on this device, so here’s the list.</Text> : null}
          {header}{body}
        </View>
      ) : wide && area ? (
        <>
          <View style={s.panel}>{chosen ? null : <View style={{ height: 10 }} />}{header}<View style={{ flex: 1, minHeight: 0, paddingTop: chosen ? 20 : 0 }}>{body}</View></View>
          <View style={s.wideTools} pointerEvents="box-none">{nearMeButton}{credit}</View>
        </>
      ) : !area ? null : (
        <HomeSheet stops={stops} stop={stop} onStop={setStop} fixed={chosen ? COURT_OPEN : undefined} header={header}
          floating={stop === 2 && !chosen ? null : <>{nearMeButton}{credit}</>}>{body}</HomeSheet>
      )}
      {top}
      {prompt}
      <StillGoingSheet key={needsAnswer?.id ?? 'none'} game={needsAnswer} onDone={() => { if (needsAnswer) setDismissed(needsAnswer.id); reload(); }} />
    </View>
  );
}

const s = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', zIndex: 2 },
  brand: { fontSize: 22, fontWeight: '800', letterSpacing: -0.7, color: C.ink },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingLeft: 20, paddingRight: 16, paddingBottom: 10 },
  title: { flexShrink: 1, fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.6, color: C.text },
  near: { height: 44, paddingLeft: 13, paddingRight: 16, borderRadius: 22, borderWidth: BORDER, borderColor: C.ink, backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', gap: 7, ...lift },
  credit: { fontSize: 10, color: C.textDim, backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1, overflow: 'hidden' },
  panel: { position: 'absolute', left: 0, top: 0, bottom: 0, width: PANEL, paddingTop: 6, backgroundColor: C.card, borderRightWidth: 1, borderColor: C.line },
  wideTools: { position: 'absolute', left: PANEL + 16, right: 16, bottom: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  empty: { fontSize: 15, lineHeight: 21, color: C.textDim, paddingHorizontal: 20, paddingVertical: 18 },
  notice: { fontSize: 14, color: C.textDim, paddingHorizontal: 20, paddingBottom: 12 },
  error: { color: C.ink, fontWeight: '600', backgroundColor: C.rose, padding: 12, borderRadius: 14, marginHorizontal: 20, marginVertical: 8 },
});
