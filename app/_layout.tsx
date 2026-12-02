import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Platform, StyleSheet, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BrandMark } from '../src/components/BrandMark';
import { initAdMob, maybeShowAppOpenAd } from '../src/services/ads';
import { useAuthStore } from '../src/store/useAuthStore';
import { useGymStore } from '../src/store/useGymStore';
import { COLORS, SPACING } from '../src/theme/tokens';

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();

  const isHydrated = useGymStore((s) => s.isHydrated);
  const hasCompletedSetup = useGymStore((s) => s.hasCompletedSetup);
  const hydrate = useGymStore((s) => s.hydrate);

  const isAuthInitialized = useAuthStore((s) => s.isInitialized);
  const user = useAuthStore((s) => s.user);
  const startAuthListener = useAuthStore((s) => s.startAuthListener);
  const [minSplashDone, setMinSplashDone] = useState(false);
  const currentSegmentRef = useRef<string | undefined>(segments[0]);
  const backgroundedAtRef = useRef<number | null>(null);

  useEffect(() => {
    currentSegmentRef.current = segments[0];
  }, [segments]);

  useEffect(() => {
    const timer = setTimeout(() => setMinSplashDone(true), 900);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    hydrate();
    initAdMob();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        backgroundedAtRef.current = Date.now();
      } else if (nextState === 'active') {
        hydrate();
        if (backgroundedAtRef.current !== null) {
          const bgDuration = Date.now() - backgroundedAtRef.current;
          backgroundedAtRef.current = null;
          maybeShowAppOpenAd({
            currentSegment: currentSegmentRef.current,
            backgroundDurationMs: bgDuration,
          });
        }
      }
    });
    return () => sub.remove();
  }, [hydrate]);

  useEffect(() => {
    const unsubscribe = startAuthListener();
    return unsubscribe;
  }, [startAuthListener]);

  useEffect(() => {
    if (!isHydrated || !isAuthInitialized || !minSplashDone) return;
    const onLoginScreen = segments[0] === 'login';
    const onLegalScreen = segments[0] === 'legal';
    const onSetupScreen = segments[0] === 'setup-split';

    if (!user && !onLoginScreen && !onLegalScreen) {
      router.replace('/login');
    } else if (user && !hasCompletedSetup && !onSetupScreen && !onLegalScreen) {
      router.replace('/setup-split');
    } else if (user && hasCompletedSetup && (onLoginScreen || onSetupScreen)) {
      router.replace('/(tabs)');
    }
  }, [isHydrated, isAuthInitialized, minSplashDone, user, hasCompletedSetup, segments, router]);

  if (!isHydrated || !isAuthInitialized || !minSplashDone) {
    return (
      <View style={styles.splash}>
        <StatusBar style="light" />
        <BrandMark size={92} vertical wordmarkSize={34} showTagline />
        <ActivityIndicator
          size="small"
          color={COLORS.accent}
          style={styles.splashLoader}
        />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={styles.webShell}>
        <View style={styles.appFrame}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: COLORS.bg },
            }}
          >
            <Stack.Screen name="login" options={{ headerShown: false }} />
            <Stack.Screen name="setup-split" options={{ headerShown: false }} />
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="workout"
              options={{
                presentation: 'card',
                animation: 'slide_from_bottom',
              }}
            />
            <Stack.Screen
              name="legal"
              options={{
                presentation: 'card',
                animation: 'slide_from_right',
              }}
            />
          </Stack>
        </View>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  webShell: {
    flex: 1,
    backgroundColor: Platform.OS === 'web' ? '#050608' : COLORS.bg,
    alignItems: Platform.OS === 'web' ? 'center' : 'stretch',
  },
  appFrame: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 460 : undefined,
    backgroundColor: COLORS.bg,
    borderLeftWidth: Platform.OS === 'web' ? 1 : 0,
    borderRightWidth: Platform.OS === 'web' ? 1 : 0,
    borderColor: COLORS.border,
  },
  splash: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashLoader: {
    marginTop: SPACING.xxl,
  },
});
