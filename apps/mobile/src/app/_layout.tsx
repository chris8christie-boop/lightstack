import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { FeedbackProvider } from '@/components/feedback';
import { ConfigMissing, SessionError } from '@/components/system-screens';
import { configured } from '@/lib/env';
import { SessionProvider, useSession } from '@/lib/session';
import { useWebProtections } from '@/lib/web-protections';
import { ThemeProvider, useTheme } from '@/theme/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Refetch when the app returns to the foreground on phones (the web uses window focus).
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', s => focusManager.setFocused(s === 'active'));
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: Platform.OS === 'web' },
          mutations: { retry: 0 },
        },
      }),
  );
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <SessionProvider>
            <FeedbackProvider>
              <Root />
            </FeedbackProvider>
          </SessionProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

function Root() {
  const { scheme, c } = useTheme();
  const { status } = useSession();
  useWebProtections();

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.bg).catch(() => {});
  }, [c.bg]);

  useEffect(() => {
    if (status !== 'loading' || !configured) SplashScreen.hide();
  }, [status]);

  const navTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, primary: c.tint, background: c.bg, card: c.bg, text: c.ink, border: c.sep, notification: c.heart },
    };
  }, [scheme, c]);

  // Only the first load hides the app. Later loads (the anonymous sign in while joining, or signing in
  // to another account) keep the screens mounted, so a form part way through is not lost.
  const [shown, setShown] = useState(false);
  if (status !== 'loading' && !shown) setShown(true);

  if (!configured) return <ConfigMissing />;
  if (status === 'loading' && !shown) return null;
  if (status === 'error') return <SessionError />;

  const member = status === 'member';
  return (
    <NavThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Protected guard={member}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="post/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
          <Stack.Screen name="compose" options={{ presentation: 'transparentModal', animation: 'fade' }} />
          <Stack.Screen name="monograph/[author]/[key]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={!member}>
          <Stack.Screen name="welcome" />
          <Stack.Screen name="join/[code]" />
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Screen name="+not-found" />
      </Stack>
    </NavThemeProvider>
  );
}
