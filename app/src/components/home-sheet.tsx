import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { C } from '@/lib/theme';

/** Sizes the sheet snaps to, in px: mostly map, half and half, mostly list */
export type Stops = readonly [number, number, number];

/**
 * The white panel over the map. Drag the top of it (or tap the handle) for more list or more map.
 * `fixed` pins it to one height, for when a single court is open.
 */
export function HomeSheet({ stops, stop, onStop, fixed, floating, header, children }: {
  stops: Stops; stop: 0 | 1 | 2; onStop: (s: 0 | 1 | 2) => void; fixed?: number;
  /** Rides just above the sheet's top edge */
  floating: ReactNode; header: ReactNode; children: ReactNode;
}) {
  const rest = fixed ?? stops[stop];
  const [height] = useState(() => new Animated.Value(rest));
  const [low, mid, high] = stops;
  useEffect(() => { Animated.timing(height, { toValue: rest, duration: 220, useNativeDriver: false }).start(); }, [height, rest]);

  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => !fixed && Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderMove: (_, g) => height.setValue(Math.min(high, Math.max(low, rest - g.dy))),
    onPanResponderRelease: (_, g) => {
      const aim = rest - g.dy - g.vy * 150;   // a flick counts for more than where the finger stopped
      const near = ([0, 1, 2] as const).reduce((a, b) => (Math.abs([low, mid, high][b] - aim) < Math.abs([low, mid, high][a] - aim) ? b : a));
      if (near === stop) Animated.timing(height, { toValue: rest, duration: 180, useNativeDriver: false }).start();
      else onStop(near);
    },
    onPanResponderTerminate: () => Animated.timing(height, { toValue: rest, duration: 180, useNativeDriver: false }).start(),
  }), [height, rest, stop, onStop, low, mid, high, fixed]);

  return (
    <Animated.View style={[s.sheet, { height }]}>
      <View style={s.floating} pointerEvents="box-none">{floating}</View>
      <View {...pan.panHandlers} style={{ touchAction: 'none' } as object}>
        {fixed ? <View style={{ height: 14 }} /> : (
          <Pressable onPress={() => onStop(stop === 1 ? 2 : 1)} style={s.grab} hitSlop={{ top: 8 }} accessibilityRole="button"
            accessibilityLabel={stop === 2 ? 'Show more of the map' : 'Show more of the list'}>
            <View style={s.bar} />
          </Pressable>
        )}
        {header}
      </View>
      <View style={{ flex: 1, minHeight: 0 }}>{children}</View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.card, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderTopWidth: 1, borderColor: C.line, boxShadow: '0px -2px 12px rgba(28,29,33,0.10)' },
  floating: { position: 'absolute', left: 16, right: 16, bottom: '100%', paddingBottom: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  grab: { alignItems: 'center', height: 24, justifyContent: 'center' },
  bar: { width: 38, height: 4, borderRadius: 2, backgroundColor: '#C4C8D0' },
});
