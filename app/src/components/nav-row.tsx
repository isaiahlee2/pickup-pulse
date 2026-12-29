import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { BORDER, C } from '@/lib/theme';
import { Icon, type IconName } from './icons';
import { Text } from './text';

/** White box that groups settings rows */
export const Group = ({ children }: { children: ReactNode }) => <View style={s.group}>{children}</View>;

/** A row that opens another screen */
export function NavRow({ icon, label, detail, onPress, first, danger }: { icon?: IconName; label: string; detail?: string; onPress: () => void; first?: boolean; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.row, !first && s.line, pressed && { backgroundColor: C.cardAlt }]} accessibilityRole="button" accessibilityLabel={detail ? `${label}. ${detail}` : label}>
      {icon ? <Icon name={icon} size={20} /> : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[s.label, danger && { color: C.dangerText }]}>{label}</Text>
        {detail ? <Text style={s.detail} numberOfLines={1}>{detail}</Text> : null}
      </View>
      <Icon name="right" size={16} color={C.textMuted} />
    </Pressable>
  );
}

/** A row with an on/off switch */
export function SwitchRow({ label, detail, value, onChange, first }: { label: string; detail?: string; value: boolean; onChange: (v: boolean) => void; first?: boolean }) {
  return (
    <View style={[s.row, !first && s.line]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.label}>{label}</Text>
        {detail ? <Text style={s.detail}>{detail}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} trackColor={{ true: C.accent, false: C.disabled }} thumbColor={C.ink} {...({ activeThumbColor: C.ink } as object)} />
    </View>
  );
}

const s = StyleSheet.create({
  group: { backgroundColor: C.card, borderRadius: 18, borderWidth: BORDER, borderColor: C.line, overflow: 'hidden', marginBottom: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16, paddingVertical: 10 },
  line: { borderTopWidth: 1, borderColor: C.soft },
  label: { fontSize: 16, lineHeight: 21, fontWeight: '600', color: C.text },
  detail: { fontSize: 14, lineHeight: 19, color: C.textDim, marginTop: 1 },
});
