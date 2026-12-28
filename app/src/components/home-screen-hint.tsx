import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { C } from '@/lib/theme';
import { isInstalled, isIOS } from '@/lib/web-push';
import { Icon } from './icons';
import { Text } from './text';

const KEY = 'pp_install_hint';
const shouldShow = () => {
  try { return isIOS() && !isInstalled() && window.localStorage.getItem(KEY) !== '1'; } catch { return false; }
};

/**
 * iPhone browsers only. Points to the setup steps instead of saying "add to home screen" right here,
 * because the home screen version starts signed out: people need to save their account first.
 */
export function HomeScreenHint() {
  const [show, setShow] = useState(shouldShow);
  if (!show) return null;
  const dismiss = () => {
    setShow(false);
    try { window.localStorage.setItem(KEY, '1'); } catch { /* just hide it */ }
  };
  return (
    <View style={s.box}>
      <Pressable onPress={() => router.push('/alerts')} style={s.main} accessibilityRole="button">
        <Icon name="bell" size={20} />
        <Text style={s.text}><Text style={{ fontWeight: '700' }}>Put it on your home screen</Text> and get notified about games.</Text>
      </Pressable>
      <Pressable onPress={dismiss} style={s.x} accessibilityRole="button" accessibilityLabel="Dismiss"><Icon name="x" size={18} width={2.6} /></Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.soft, borderRadius: 16, marginHorizontal: 16, marginTop: 8, marginBottom: 12 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14, paddingVertical: 12 },
  text: { flex: 1, color: C.text, fontSize: 15, lineHeight: 20 },
  x: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
