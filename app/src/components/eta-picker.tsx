import { Pressable, StyleSheet, View } from 'react-native';

import { ETAS } from '@/hooks/use-game-actions';
import { C } from '@/lib/theme';
import { Text } from './text';

export function EtaPicker({ onPick, onCancel }: { onPick: (min: number) => void; onCancel: () => void }) {
  return (
    <View>
      <View style={s.head}>
        <Text style={s.q}>When will you get there?</Text>
        <Pressable onPress={onCancel} hitSlop={12} accessibilityRole="button"><Text style={s.cancel}>cancel</Text></Pressable>
      </View>
      <View style={s.row}>
        {ETAS.map((e) => (
          <Pressable key={e.min} onPress={() => onPick(e.min)} style={[s.chip, e.min === 0 && { backgroundColor: C.accent }]} accessibilityRole="button" accessibilityLabel={e.label}>
            <Text style={s.chipText} numberOfLines={1}>{e.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  q: { fontSize: 16, fontWeight: '800', letterSpacing: -0.3, color: C.text },
  cancel: { fontSize: 14, fontWeight: '600', color: C.textDim, textDecorationLine: 'underline' },
  row: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, minWidth: 0, minHeight: 48, borderRadius: 14, borderWidth: 1.5, borderColor: C.ink, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: 14, fontWeight: '800', color: C.ink },
});
