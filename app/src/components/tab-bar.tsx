import type { ComponentProps } from 'react';
import type { Tabs } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { C, TAB_H } from '@/lib/theme';
import { Icon, type IconName } from './icons';
import { Text } from './text';
import { CountBadge } from './ui';

type Props = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];
/** Posting isn't a tab: it opens from "Start a game" */
const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Games', icon: 'map' }, crew: { label: 'Crew', icon: 'crew' }, me: { label: 'Me', icon: 'me' },
};

export function TabBar({ state, navigation, unread }: Props & { unread: number }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.wrap, { paddingBottom: insets.bottom }]}>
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
            <Pressable key={r.key} onPress={press} style={[s.tab, on && { backgroundColor: C.soft }]} accessibilityRole="tab" accessibilityState={{ selected: on }}
              accessibilityLabel={badge ? `${t.label}, ${badge} unread` : t.label}>
              <Icon name={t.icon} size={21} width={on ? 2.3 : 2} />
              <Text style={{ fontSize: 13, lineHeight: 16, fontWeight: on ? '700' : '500', color: C.ink }}>{t.label}</Text>
              {badge ? <CountBadge n={badge} style={{ position: 'absolute', top: 0, right: '24%' }} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { backgroundColor: C.card, borderTopWidth: 1, borderColor: C.line, alignItems: 'center' },
  bar: { width: '100%', maxWidth: 480, height: TAB_H, flexDirection: 'row', gap: 6, paddingVertical: 5, paddingHorizontal: 14 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: 16 },
});
