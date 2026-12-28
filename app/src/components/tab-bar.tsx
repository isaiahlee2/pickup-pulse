import type { ComponentProps } from 'react';
import type { Tabs } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, pop } from '@/lib/theme';
import { Icon, type IconName } from './icons';
import { Text } from './text';
import { CountBadge } from './ui';

type Props = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];
const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Games', icon: 'map' }, post: { label: 'Post', icon: 'post' }, crew: { label: 'Crew', icon: 'crew' }, me: { label: 'Me', icon: 'me' },
};

export function TabBar({ state, navigation, unread }: Props & { unread: number }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.wrap, { bottom: insets.bottom + 12 }]} pointerEvents="box-none">
      <View style={s.bar} accessibilityRole="tablist">
        {state.routes.map((r, i) => {
          const t = TABS[r.name];
          if (!t) return null;
          const on = state.index === i;
          const badge = r.name === 'crew' ? unread : 0;
          const press = () => {
            const e = navigation.emit({ type: 'tabPress', target: r.key, canPreventDefault: true });
            if (!on && !e.defaultPrevented) navigation.navigate(r.name, r.params);
          };
          return (
            <Pressable key={r.key} onPress={press} style={[s.tab, on && s.on]} accessibilityRole="tab" accessibilityState={{ selected: on }}
              accessibilityLabel={badge ? `${t.label}, ${badge} unread` : t.label}>
              <Icon name={t.icon} size={21} width={on ? 2.5 : 2.1} />
              <Text style={{ fontSize: 12, fontWeight: on ? '800' : '600', color: C.ink }}>{t.label}</Text>
              {badge ? <CountBadge n={badge} style={{ position: 'absolute', top: -4, right: '18%' }} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 14, right: 14, alignItems: 'center' },
  bar: { width: '100%', maxWidth: 480, height: 66, flexDirection: 'row', gap: 4, padding: 5, backgroundColor: C.card, borderWidth: 2.5, borderColor: C.ink, borderRadius: 24, ...pop(4) },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 1, borderRadius: 17, borderWidth: 2, borderColor: 'transparent' },
  on: { backgroundColor: C.accent, borderColor: C.ink },
});
