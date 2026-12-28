import { router } from 'expo-router';
import { View } from 'react-native';

import { C } from '@/lib/theme';
import { Button, Empty } from './ui';

/** Dead ends (bad link, removed game) always offer a way back to the games. */
export function NotHere({ title, sub }: { title: string; sub?: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', padding: 24 }}>
      <Empty icon="shrug" title={title} sub={sub} />
      <Button style={{ alignSelf: 'center', width: '100%', maxWidth: 320 }} label="See what’s on" onPress={() => router.replace('/')} />
    </View>
  );
}
