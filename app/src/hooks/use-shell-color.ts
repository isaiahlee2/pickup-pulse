import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Platform } from 'react-native';

import { C } from '@/lib/theme';

function paint(color: string) {
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  document.documentElement.style.background = color;
  document.body.style.background = color;
}

/** Colors the strip behind the phone's clock to match this screen, and puts it back when you leave. */
export function useShellColor(color: string) {
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'web') return;
    paint(color);
    return () => paint(C.bg);
  }, [color]));
}
