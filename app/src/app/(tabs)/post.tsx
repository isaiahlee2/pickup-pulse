import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text, TextInput } from '@/components/text';
import { TimeField } from '@/components/time-field';
import { Button, Choice, field, IconButton, Label, NumberField, Pill, Title } from '@/components/ui';
import { useArea } from '@/hooks/use-area';
import { useLocations } from '@/hooks/use-locations';
import { useUserId } from '@/hooks/use-session';
import { alert } from '@/lib/alert';
import { AREA_KM } from '@/lib/areas';
import { metersBetween } from '@/lib/geo';
import { goBackOr } from '@/lib/nav';
import { friendlyError, supabase } from '@/lib/supabase';
import { C, SKILL_LEVELS, SPORTS } from '@/lib/theme';
import { formatMiles } from '@/lib/units';

type When = 'now' | 'today' | 'tomorrow' | 'day2';
const NEARBY_KM = 5;   // only pre-pick a court if you're actually near it

function nextQuarterHour(offsetMin = 60) {
  const d = new Date(Date.now() + offsetMin * 60_000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  return d.getHours() * 60 + d.getMinutes();
}
const dayName = (offset: number) => {
  const d = new Date(); d.setDate(d.getDate() + offset);
  return d.toLocaleDateString([], { weekday: 'long' });
};

export default function Post() {
  const uid = useUserId();
  const locations = useLocations();
  const { area, here, nearMe } = useArea();
  const { court } = useLocalSearchParams<{ court?: string }>();
  const [sport, setSport] = useState<string>('Basketball');
  const [otherSport, setOtherSport] = useState('');
  const [pickedLoc, setPickedLoc] = useState<string | null>(null);
  const [showAllCourts, setShowAllCourts] = useState(false);
  const [when, setWhen] = useState<When>('now');
  const [minuteOfDay, setMinuteOfDay] = useState(nextQuarterHour());
  const [have, setHave] = useState(2);
  const [need, setNeed] = useState(3);
  const [skill, setSkill] = useState<string>('Any');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);

  const sportName = sport === 'Other' ? otherSport.trim().replace(/^\w/, (c) => c.toUpperCase()) : sport;

  // Courts nearest you first; courts that list this sport win ties
  const courts = useMemo(() => locations
    .filter((l) => l.id === court || !area || metersBetween(area, l) < AREA_KM * 1000)
    .map((l) => ({ ...l, km: metersBetween(here, l) / 1000, fits: l.sport_types.includes(sport) }))
    .sort((a, b) => Number(b.fits) - Number(a.fits) || a.km - b.km), [locations, area, here, sport, court]);
  const nearestFit = courts.find((c) => nearMe && c.km <= NEARBY_KM)?.id ?? null;
  // A "Post a game here" link wins, then your own tap, then the nearest court (if you're close)
  const locId = court ?? pickedLoc ?? nearestFit;
  const loc = locations.find((l) => l.id === locId) ?? null;
  const visibleCourts = showAllCourts ? courts : courts.filter((c, i) => i < 3 || c.id === locId);

  const dayOffset = { now: 0, today: 0, tomorrow: 1, day2: 2 }[when];
  const startTime = useMemo(() => {
    const d = new Date(now);
    if (when === 'now') return d;
    d.setDate(d.getDate() + dayOffset);
    d.setHours(Math.floor(minuteOfDay / 60), minuteOfDay % 60, 0, 0);
    return d;
  }, [when, minuteOfDay, now, dayOffset]);
  const timeLabel = startTime.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const inPast = when === 'today' && startTime.getTime() < now;
  const whenLabel = when === 'now' ? 'Now' : `${when === 'today' ? 'Today' : when === 'tomorrow' ? 'Tomorrow' : dayName(2)} ${timeLabel}`;

  const blocker = !loc ? 'Pick a court' : sport === 'Other' && sportName.length < 2 ? 'Type the sport'
    : inPast ? 'That time already passed' : null;

  async function submit() {
    if (!uid || !loc || blocker) return;
    setBusy(true);
    const text = note.trim() || (need > 0 ? `Need ${need} for ${sportName.toLowerCase()}` : `${sportName} — come through`);
    const { data, error } = await supabase.from('games').insert({
      creator_id: uid, location_id: loc.id, location_name: loc.name, location_lat: loc.lat, location_lng: loc.lng,
      sport: sportName, skill_level: skill, note: text, total_players: have, spots_needed: need,
      game_start_time: (when === 'now' ? new Date() : startTime).toISOString(),
    }).select('id').single();
    setBusy(false);
    if (error) return alert('Couldn’t post', friendlyError(error));
    setNote(''); setOtherSport(''); setPickedLoc(null);
    if (court) router.setParams({ court: undefined });
    alert('Posted!', 'Share the link in your group chats to fill it faster.');
    router.push({ pathname: '/game/[id]', params: { id: (data as { id: string }).id } });
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24, maxWidth: 640, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
          <View style={s.head}>
            <Title>Start a game</Title>
            <IconButton icon="x" size={44} label="Close" onPress={() => goBackOr()} />
          </View>

          <Label>Sport</Label>
          <View style={s.wrap}>
            {SPORTS.map((sp) => <Pill key={sp} label={sp} sport={sp} active={sport === sp} onPress={() => setSport(sp)} />)}
            <Pill label="Other" sport="Other" active={sport === 'Other'} onPress={() => setSport('Other')} />
          </View>
          {sport === 'Other' ? (
            <TextInput style={[s.input, { marginTop: -6 }]} value={otherSport} onChangeText={setOtherSport} maxLength={24}
              placeholder="Spikeball, hockey, cricket…" autoFocus accessibilityLabel="Sport name" />
          ) : null}

          <Label>Where</Label>
          {area && !nearMe ? <Text style={[s.dim, { marginTop: -4, marginBottom: 8 }]}>Courts in {area.name}. Switch areas on the Games map.</Text> : null}
          <View style={{ marginBottom: 18 }}>
            {visibleCourts.map((l) => (
              <Choice key={l.id} label={l.name} detail={nearMe ? formatMiles(l.km) ?? undefined : undefined} on={locId === l.id}
                onPress={() => { setPickedLoc(l.id); if (court) router.setParams({ court: undefined }); }} />
            ))}
            {courts.length > 3 ? (
              <Pressable onPress={() => setShowAllCourts(!showAllCourts)} hitSlop={8} style={{ paddingVertical: 6 }}>
                <Text style={s.link}>{showAllCourts ? 'Show fewer' : `Show all ${courts.length} courts`}</Text>
              </Pressable>
            ) : null}
          </View>

          <Label>When</Label>
          <View style={s.grid}>
            {([['now', 'Right now'], ['today', 'Later today'], ['tomorrow', 'Tomorrow'], ['day2', dayName(2)]] as [When, string][]).map(([id, text]) => (
              <Pressable key={id} onPress={() => setWhen(id)} style={[s.whenBtn, when === id && { backgroundColor: C.accent }]} accessibilityRole="radio" accessibilityState={{ checked: when === id }}>
                <Text style={{ color: C.ink, fontWeight: when === id ? '800' : '600', fontSize: 15 }}>{text}</Text>
              </Pressable>
            ))}
          </View>
          {when !== 'now' ? (
            <View style={{ marginTop: 10 }}>
              <TimeField minuteOfDay={minuteOfDay} onChange={setMinuteOfDay} invalid={inPast} />
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 12, marginVertical: 18 }}>
            <NumberField label="Players there" value={have} onChange={setHave} min={1} hint="Including you" />
            <NumberField label="Players needed" value={need} onChange={setNeed} min={0} />
          </View>

          <Label>Skill level</Label>
          <View style={s.wrap}>{SKILL_LEVELS.map((sk) => <Pill key={sk} label={sk} active={skill === sk} onPress={() => setSkill(sk)} />)}</View>

          <Label>Note (optional)</Label>
          <TextInput style={[s.input, s.note]} multiline maxLength={300} value={note} onChangeText={setNote}
            placeholder="Running 5s, winners stay. Bring a dark shirt." accessibilityLabel="Note" />
        </ScrollView>

        {/* Always-visible post bar: no scrolling to the bottom to find the button */}
        <View style={[s.bar, { marginBottom: 12 }]}>
          <Text style={s.summary} numberOfLines={1}>
            {sportName || 'Other'} · {loc?.name ?? 'no court yet'} · {whenLabel} · need {need}
          </Text>
          <Button label={blocker ?? 'Post game'} onPress={submit} loading={busy} disabled={!!blocker} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  dim: { color: C.textDim, fontSize: 14, lineHeight: 19 },
  link: { color: C.textDim, fontSize: 14, fontWeight: '600', textDecorationLine: 'underline' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  whenBtn: { flexBasis: '45%', flexGrow: 1, padding: 12, minHeight: 48, borderRadius: 14, borderWidth: 1.5, borderColor: C.ink, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  input: { ...field, marginBottom: 20 },
  note: { minHeight: 84, textAlignVertical: 'top' },
  bar: { paddingHorizontal: 16, paddingTop: 8, gap: 6, maxWidth: 512, width: '100%', alignSelf: 'center' },
  summary: { color: C.textDim, fontSize: 13, fontWeight: '600', textAlign: 'center' },
});
