import { Tabs } from 'expo-router';

import { TabBar } from '@/components/tab-bar';
import { useUnreadMessages } from '@/hooks/use-unread-messages';
import { C } from '@/lib/theme';

export default function TabsLayout() {
  const unread = useUnreadMessages();
  return (
    <Tabs tabBar={(p) => <TabBar {...p} unread={unread} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }}>
      <Tabs.Screen name="index" options={{ title: 'Games' }} />
      <Tabs.Screen name="post" options={{ title: 'Post' }} />
      <Tabs.Screen name="crew" options={{ title: 'Crew' }} />
      <Tabs.Screen name="me" options={{ title: 'Me' }} />
    </Tabs>
  );
}
