import { Stack } from 'expo-router';

import { NotHere } from '@/components/not-here';

export default function NotFound() {
  return (
    <>
      <Stack.Screen options={{ title: 'Pickup Pulse' }} />
      <NotHere title="out of bounds" sub="That page doesn’t exist. The link might be cut off." />
    </>
  );
}
