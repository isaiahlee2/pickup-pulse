import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { C } from '@/lib/theme';
import { Icon } from './icons';
import { Text } from './text';

const KEY = 'pp_home_hint_dismissed';

function shouldShow(): boolean {
  if (Platform.OS !== 'web') return false;
  try {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const standalone = (navigator as unknown as { standalone?: boolean }).standalone === true
      || window.matchMedia('(display-mode: standalone)').matches;
    return ios && !standalone && window.localStorage.getItem(KEY) !== '1';
  } catch {
    return false;
  }
}

/** iPhone Safari only: one-time tip to save the site to the home screen so it opens like an app. */
export function HomeScreenHint() {
  const [show, setShow] = useState(shouldShow);

  if (!show) return null;
  const dismiss = () => {
    setShow(false);
    try { window.localStorage.setItem(KEY, '1'); } catch { /* storage unavailable — just hide */ }
  };

  return (
    <View style={s.box}>
      <Text style={s.text}>
        <Text style={{ fontWeight: '800', color: C.text }}>Make it an app: </Text>
        tap the Share button below, then <Text style={{ fontWeight: '800', color: C.text }}>Add to Home Screen</Text>.
      </Text>
      <Pressable onPress={dismiss} hitSlop={12} accessibilityRole="button" accessibilityLabel="Dismiss"><Icon name="x" size={18} width={2.8} /></Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.yellow, borderColor: C.ink, borderWidth: 2, borderRadius: 16, padding: 12, marginHorizontal: 16, marginTop: 8, marginBottom: 12 },
  text: { flex: 1, color: C.text, fontSize: 14, lineHeight: 20 },
});
