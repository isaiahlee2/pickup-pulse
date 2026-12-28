import type { ReactNode } from 'react';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, pop, sportColor } from '@/lib/theme';
import { Icon, SportIcon, type IconName } from './icons';
import { Text, TextInput } from './text';

export function Pill({ label, active, onPress, sport }: { label: string; active: boolean; onPress: () => void; sport?: string }) {
  return (
    <Pressable onPress={onPress} style={[s.pill, active && { backgroundColor: C.ink }]}
      accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={label}>
      {sport ? <SportIcon sport={sport} size={17} color={active ? '#fff' : C.ink} /> : null}
      <Text style={[s.pillText, active && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

/** Pressing a sticker pushes it down onto its shadow */
export function Button({ label, onPress, variant = 'primary', icon, loading, disabled, style, accessibilityLabel }: {
  label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger'; icon?: IconName;
  loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; accessibilityLabel?: string;
}) {
  const bg = { primary: C.accent, secondary: C.card, danger: C.rose }[variant];
  const off = !!(disabled || loading);
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled: off }}
      style={({ pressed }) => [s.btn, { backgroundColor: off ? C.disabled : bg }, off ? null : pressed ? s.pressed : pop(3), style]}>
      {loading ? <ActivityIndicator color={C.ink} /> : (
        <>
          {icon ? <Icon name={icon} size={18} color={off ? C.textMuted : C.ink} /> : null}
          {label ? <Text style={[s.btnText, off && { color: C.textMuted }]} numberOfLines={1}>{label}</Text> : null}
        </>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, onPress, label, badge, size = 48, bg = C.card, style }: {
  icon: IconName; onPress: () => void; label: string; badge?: number; size?: number; bg?: string; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4}
      style={({ pressed }) => [s.iconBtn, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }, pressed ? s.pressed : pop(3), style]}>
      <Icon name={icon} size={Math.round(size * 0.46)} />
      {badge ? <CountBadge n={badge} style={{ position: 'absolute', top: -7, right: -7 }} /> : null}
    </Pressable>
  );
}

export function CountBadge({ n, style }: { n: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.count, style]}><Text style={s.countText}>{n > 9 ? '9+' : n}</Text></View>;
}

/** A slightly crooked label, like it was stuck on by hand */
export function Sticker({ text, bg = C.accent, tilt = -5, size = 16, style }: { text: string; bg?: string; tilt?: number; size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.sticker, { backgroundColor: bg, transform: [{ rotate: `${tilt}deg` }] }, style]}>
      <Text style={{ fontSize: size, fontWeight: '800', color: C.ink }} numberOfLines={1}>{text}</Text>
    </View>
  );
}

export function SportBadge({ sport, size = 48 }: { sport: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: C.ink, backgroundColor: sportColor(sport), alignItems: 'center', justifyContent: 'center' }}>
      <SportIcon sport={sport} size={Math.round(size * 0.54)} />
    </View>
  );
}

const AVATARS = [C.blue, C.yellow, '#FF9ECB', C.mint, C.orange, '#CFC6FF'];
export function Avatar({ name, id, size = 40 }: { name: string; id: string; size?: number }) {
  const initials = name.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const hue = [...id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % AVATARS.length;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: C.ink, backgroundColor: AVATARS[hue], alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontWeight: '800', fontSize: Math.round(size * 0.38), color: C.ink }}>{initials}</Text>
    </View>
  );
}

/** Type the number (numeric keypad on phones). Clamped to min–max when you leave the field. */
export function NumberField({ label, value, onChange, min = 0, max = 60, hint }: {
  label: string; value: number; onChange: (n: number) => void; min?: number; max?: number; hint?: string;
}) {
  const [text, setText] = useState(String(value));
  const commit = () => {
    const n = Math.min(max, Math.max(min, parseInt(text, 10) || min));
    setText(String(n)); onChange(n);
  };
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <Label>{label}</Label>
      <TextInput style={s.num} value={text} keyboardType="number-pad" inputMode="numeric" maxLength={2}
        selectTextOnFocus accessibilityLabel={label}
        onChangeText={(t) => { const d = t.replace(/[^0-9]/g, ''); setText(d); const n = parseInt(d, 10); if (!Number.isNaN(n)) onChange(Math.min(max, Math.max(min, n))); }}
        onBlur={commit} />
      {hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

export const Label = ({ children }: { children: ReactNode }) => <Text style={s.label}>{children}</Text>;
export const Title = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={style}><Text style={s.title} accessibilityRole="header">{children}</Text></View>
);

/** A row you pick from a list (courts, reasons, friends) */
export function Choice({ label, detail, on, onPress, role = 'radio', left }: {
  label: string; detail?: string; on: boolean; onPress: () => void; role?: 'radio' | 'checkbox'; left?: ReactNode;
}) {
  return (
    <Pressable onPress={onPress} style={[s.choice, on && { backgroundColor: C.accent }]} accessibilityRole={role} accessibilityState={{ checked: on }}
      accessibilityLabel={detail ? `${label}, ${detail}` : label}>
      {left}
      <Text style={{ flex: 1, fontSize: 15, fontWeight: on ? '800' : '600', color: C.ink }} numberOfLines={1}>{label}</Text>
      {detail ? <Text style={{ fontSize: 13, color: on ? C.ink : C.textMuted }}>{detail}</Text> : null}
      {on ? <Icon name="check" size={18} width={2.8} /> : null}
    </Pressable>
  );
}

export function Tag({ text, tone = 'neutral' }: { text: string; tone?: 'neutral' | 'green' | 'yellow' | 'pink' | 'lime' }) {
  const bg = { neutral: C.card, green: C.mint, yellow: C.yellow, pink: '#FFB3D4', lime: C.accent }[tone];
  return <View style={[s.tag, { backgroundColor: bg }]}><Text style={s.tagText}>{text}</Text></View>;
}

export function Empty({ icon, title, sub }: { icon: IconName; title: string; sub?: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 36, paddingHorizontal: 24 }}>
      <View style={s.emptyIcon}><Icon name={icon} size={30} /></View>
      <Text style={{ color: C.text, fontSize: 19, fontWeight: '800', letterSpacing: -0.3, textAlign: 'center' }}>{title}</Text>
      {sub ? <Text style={{ color: C.textDim, fontSize: 15, marginTop: 6, textAlign: 'center', lineHeight: 21 }}>{sub}</Text> : null}
    </View>
  );
}

/** Plain strip behind the lower half of the floating tab bar, so scrolled text doesn't poke out underneath */
export function TabFooter() {
  const { bottom } = useSafeAreaInsets();
  return <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: bottom + 44, backgroundColor: C.bg }} />;
}

/** Shared input look, for the screens that place their own text boxes */
export const field = { backgroundColor: C.card, borderWidth: 2, borderColor: C.ink, borderRadius: 14, color: C.text, fontSize: 16, paddingHorizontal: 14, paddingVertical: 12, minHeight: 48 } as const;

const s = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 2, borderColor: C.ink, backgroundColor: C.card },
  pillText: { color: C.ink, fontSize: 15, fontWeight: '700' },
  btn: { flexDirection: 'row', gap: 7, paddingHorizontal: 14, borderRadius: 14, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  pressed: { transform: [{ translateX: 2 }, { translateY: 2 }], boxShadow: `1px 1px 0px ${C.ink}` },
  btnText: { fontSize: 16, fontWeight: '800', color: C.ink },
  iconBtn: { borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  count: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: C.pink, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  countText: { color: C.ink, fontSize: 11, fontWeight: '800' },
  sticker: { borderWidth: 2, borderColor: C.ink, borderRadius: 11, paddingVertical: 3, paddingHorizontal: 10, ...pop(2) },
  label: { fontSize: 16, color: C.text, fontWeight: '800', letterSpacing: -0.2, marginBottom: 8 },
  title: { color: C.text, fontSize: 32, fontWeight: '800', letterSpacing: -1.2, lineHeight: 34 },
  num: { ...field, fontSize: 24, fontWeight: '800', minHeight: 54, width: '100%' },
  hint: { color: C.textMuted, fontSize: 13, marginTop: 6 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, minHeight: 50, borderRadius: 14, backgroundColor: C.card, borderWidth: 2, borderColor: C.ink, marginBottom: 8 },
  tag: { paddingVertical: 3, paddingHorizontal: 10, borderRadius: 999, borderWidth: 2, borderColor: C.ink },
  tagText: { fontSize: 13, fontWeight: '700', color: C.ink },
  emptyIcon: { width: 68, height: 68, borderRadius: 34, borderWidth: 2.5, borderColor: C.ink, backgroundColor: C.yellow, alignItems: 'center', justifyContent: 'center', marginBottom: 14, transform: [{ rotate: '-6deg' }], ...pop(3) },
});
