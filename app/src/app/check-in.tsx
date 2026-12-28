import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { goBackOr } from '@/lib/nav';
import { Text } from '@/components/text';
import { Button, Choice, Empty } from '@/components/ui';
import { getPreciseFix } from '@/hooks/use-location';
import { useLocations } from '@/hooks/use-locations';
import { metersBetween } from '@/lib/geo';
import { friendlyError, supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';
import { formatFeet } from '@/lib/units';

type Result = { verified: boolean; distance_m: number; radius_m: number; message: string };

/** Server answers in meters; say it in feet. (The server's own wording is kept for flagged/odd cases.) */
function messageFor(r: Result) {
  if (r.verified || r.distance_m <= r.radius_m) return r.message;
  return `You’re ${formatFeet(r.distance_m)} away — get within ${formatFeet(r.radius_m)} of the court.`;
}

/**
 * Opened from a game card (gameId) or on its own (pick the court).
 * The phone only sends raw GPS — the server decides if you're close enough.
 */
export default function CheckIn() {
  const { gameId } = useLocalSearchParams<{ gameId?: string }>();
  const locations = useLocations();
  const [fix, setFix] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [phase, setPhase] = useState<'locating' | 'ready' | 'sending' | 'done' | 'error'>('locating');
  const [pick, setPick] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const runFix = () => getPreciseFix()
    .then((f) => { setFix(f); setPhase('ready'); })
    .catch((e) => { setErr(friendlyError(e)); setPhase('error'); });
  const locate = () => { setPhase('locating'); setErr(null); runFix(); };
  useEffect(() => { runFix(); }, []);

  const nearby = useMemo(() => fix ? locations
    .map((l) => ({ ...l, dist: metersBetween(fix, l) })).sort((a, b) => a.dist - b.dist).slice(0, 6) : [], [fix, locations]);
  const chosen = pick ?? (!gameId ? nearby[0]?.id ?? null : null);  // default to the closest court

  async function submit() {
    if (!fix) return;
    setPhase('sending');
    const { data, error } = await supabase.rpc('check_in', {
      p_lat: fix.lat, p_lng: fix.lng, p_location_id: gameId ? null : chosen, p_game_id: gameId ?? null,
    });
    if (error) { setErr(friendlyError(error)); setPhase('error'); return; }
    setResult(data as Result); setPhase('done');
  }

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={{ padding: 20, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
      <Text style={s.sub}>Verify you’re at the court. Posts with 3+ verified check-ins earn the ✓ badge.</Text>

      {phase === 'locating' ? <Empty icon="locate" title="Finding you…" sub="Stepping outside helps." /> : null}
      {fix && phase !== 'locating' ? <Text style={s.acc}>GPS accuracy ±{formatFeet(fix.accuracy)}{fix.accuracy > 60 ? ' — weak signal, results may be off' : ''}</Text> : null}

      {phase === 'ready' && !gameId ? (
        <View style={{ marginVertical: 12 }}>
          {nearby.map((l) => (
            <Choice key={l.id} label={l.name} detail={formatFeet(l.dist)} on={chosen === l.id} onPress={() => setPick(l.id)} />
          ))}
        </View>
      ) : null}

      {phase === 'sending' ? <Empty icon="locate" title="Checking…" /> : null}
      {phase === 'done' && result ? (
        <Empty icon={result.verified ? 'check' : 'pin'} title={result.verified ? 'You’re checked in' : 'Not quite there'} sub={messageFor(result)} />
      ) : null}
      {phase === 'error' ? <Empty icon="alert" title="That didn’t work" sub={err ?? 'Something went wrong'} /> : null}

      <View style={{ gap: 8, marginTop: 12 }}>
        {phase === 'ready' ? <Button label="Verify my location" onPress={submit} disabled={!gameId && !chosen} /> : null}
        {phase === 'done' && result?.verified ? <Button label="Done" onPress={() => goBackOr()} /> : null}
        {(phase === 'error' || (phase === 'done' && !result?.verified)) ? <Button variant="secondary" label="Try again" onPress={locate} /> : null}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  sub: { color: C.textDim, fontSize: 15, lineHeight: 21, marginBottom: 8 },
  acc: { color: C.textMuted, fontSize: 13, marginTop: 4 },
});
