import { useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

import { friendlyError, supabase } from '@/lib/supabase';
import { alert } from '@/lib/alert';
import { C, pop } from '@/lib/theme';
import type { FeedGame } from '@/lib/types';
import { Text } from './text';
import { Button, Choice, Label } from './ui';

/** Pops up when one of YOUR games hits its window. Reasons come from the server's settings. */
export function StillGoingSheet({ game, onDone }: { game: FeedGame | null; onDone: () => void }) {
  const [reasons, setReasons] = useState<string[]>([]);
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const asking = !!game;
  useEffect(() => {
    if (!asking) return;   // only when there's a game to ask about (and never before sign-in)
    supabase.from('app_settings').select('extend_reasons, extend_minutes').single()
      .then(({ data }) => setReasons((data?.extend_reasons as string[]) ?? []));
  }, [asking]);

  async function respond(action: 'extend' | 'end') {
    if (!game) return;
    setBusy(true);
    const { error } = await supabase.rpc('respond_still_going', { p_game_id: game.id, p_action: action, p_reason: pick });
    setBusy(false);
    if (error) alert('Hmm', friendlyError(error));
    onDone();
  }

  return (
    <Modal visible={!!game} transparent animationType="fade" onRequestClose={onDone}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <Text style={s.title}>Still going at {game?.location_name}?</Text>
          <Text style={s.sub}>Your window is up. Keep it on the map?</Text>
          <Label>Why keep it going?</Label>
          {reasons.map((r) => (
            <Choice key={r} label={r} on={pick === r} onPress={() => setPick(r)} />
          ))}
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            <Button style={{ flex: 1 }} variant="secondary" label="It's over" onPress={() => respond('end')} disabled={busy} />
            <Button style={{ flex: 1 }} label="+60 min" onPress={() => respond('extend')} disabled={!pick} loading={busy} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(17,17,17,0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  sheet: { width: '100%', maxWidth: 380, backgroundColor: C.bg, borderWidth: 2.5, borderColor: C.ink, borderRadius: 24, padding: 20, ...pop(5) },
  title: { color: C.text, fontSize: 24, lineHeight: 26, fontWeight: '800', letterSpacing: -0.8 },
  sub: { color: C.textDim, fontSize: 15, marginTop: 4, marginBottom: 18 },
});
