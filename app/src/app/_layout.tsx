import * as Notifications from 'expo-notifications';
import { DefaultTheme, router, Stack, ThemeProvider, useGlobalSearchParams, usePathname, useSegments, type ErrorBoundaryProps, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { DialogHost } from '@/components/dialog-host';
import { Icon } from '@/components/icons';
import { FONT, Text } from '@/components/text';
import { Button, Empty } from '@/components/ui';
import { SessionProvider, useSession } from '@/hooks/use-session';
import { registerForPush } from '@/lib/push';
import { goBackOr } from '@/lib/nav';
import { supabase } from '@/lib/supabase';
import { C, pop } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();

const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.bg, card: C.bg, primary: C.ink, text: C.text, border: C.bg } };

function Gate() {
  const { session, loading } = useSession();
  const segments = useSegments();
  const pathname = usePathname();
  const { next } = useGlobalSearchParams<{ next?: string }>();

  useEffect(() => { if (!loading) SplashScreen.hideAsync(); }, [loading]);

  // Once signed in: register for push + mark active
  useEffect(() => {
    if (!session) return;
    registerForPush(session.user.id);
    supabase.from('users').update({ last_active_at: new Date().toISOString() }).eq('id', session.user.id).then(() => {});
  }, [session]);

  // Tapping a push notification: everything lives on the feed for now
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener(() => { /* feed is the landing screen */ });
    return () => sub.remove();
  }, []);

  const onSignIn = segments[0] === 'sign-in';
  // Someone opening a shared game link signs in first, then lands on that game (not the feed).
  // Only same-site paths are honored, so ?next= can't bounce people to another website.
  const safeNext = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/sign-in') ? next : null;
  // The navigator stays mounted and we redirect inside it — swapping it out for a <Redirect>
  // dropped the shared-game link on the way through sign-in.
  useEffect(() => {
    if (loading) return;
    if (!session && !onSignIn) {
      router.replace((pathname && pathname !== '/' ? { pathname: '/sign-in', params: { next: pathname } } : '/sign-in') as Href);
    } else if (session && onSignIn) {
      router.replace((safeNext ?? '/') as Href);
    }
  }, [loading, session, onSignIn, pathname, safeNext]);

  if (loading) return null;
  const redirecting = (!session && !onSignIn) || (!!session && onSignIn);
  return (
    <>
    <Stack screenOptions={{ headerStyle: { backgroundColor: C.bg }, headerTintColor: C.text, headerShadowVisible: false, headerTitleAlign: 'center', headerTitleStyle: { fontFamily: FONT, fontWeight: '800', fontSize: 18 }, contentStyle: { backgroundColor: C.bg }, headerLeft: BackOrFeed }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      <Stack.Screen name="check-in" options={{ presentation: 'modal', title: 'Check in' }} />
      <Stack.Screen name="invite" options={{ presentation: 'modal', title: 'Invite' }} />
      <Stack.Screen name="game/[id]" options={{ title: 'Game' }} />
      <Stack.Screen name="court/[id]" options={{ title: 'Court' }} />
      <Stack.Screen name="inbox" options={{ title: 'Inbox' }} />
      <Stack.Screen name="chat/[id]" options={{ title: 'Chat' }} />
      <Stack.Screen name="profile/[id]" options={{ presentation: 'modal', title: 'Player' }} />
      <Stack.Screen name="report" options={{ presentation: 'modal', title: 'Report' }} />
    </Stack>
    {/* Blank cover for the split second before a redirect lands */}
    {redirecting ? <View style={[StyleSheet.absoluteFill, { backgroundColor: C.bg }]} /> : null}
    </>
  );
}

/** Header button on every non-tab screen: back if there's history, otherwise "games" (e.g. opened from a shared link). */
function BackOrFeed({ canGoBack }: { canGoBack?: boolean }) {
  return (
    <Pressable onPress={() => goBackOr()} hitSlop={8} style={st.back} accessibilityRole="button" accessibilityLabel={canGoBack ? 'Back' : 'Go to games'}>
      <Icon name="left" size={17} width={2.8} />
      <Text style={{ fontSize: 15, fontWeight: '800', color: C.ink }}>{canGoBack ? 'back' : 'games'}</Text>
    </Pressable>
  );
}

/**
 * If any screen crashes, show this instead of a blank page — with a way back and a line
 * saying what broke, so a screenshot of it tells us exactly where to look.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Empty icon="alert" title="Something went wrong on this screen." sub={String(error?.message ?? error).slice(0, 200)} />
      <View style={{ width: '100%', maxWidth: 320, gap: 10 }}>
        <Button label="Back to games" onPress={() => { router.replace('/'); retry(); }} />
        <Button label="Reload" variant="secondary" onPress={() => { if (Platform.OS === 'web') window.location.reload(); else retry(); }} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 38, paddingLeft: 9, paddingRight: 13, marginLeft: 14, borderRadius: 19, borderWidth: 2, borderColor: C.ink, backgroundColor: C.card, ...pop(2) },
});

export default function RootLayout() {
  return (
    <ThemeProvider value={theme}>
      <SessionProvider>
        <StatusBar style="dark" />
        <Gate />
        <DialogHost />
      </SessionProvider>
    </ThemeProvider>
  );
}
