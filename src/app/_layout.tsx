// Root stack: tabs shell, deck setup, deck stack, seeds.
// Fonts load before the splash hides, then the database opens so Home can read it synchronously on focus.

import {
  BricolageGrotesque_400Regular,
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
} from '@expo-google-fonts/bricolage-grotesque';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Platform, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { syncDueSnapshot } from '@/api/push';
import { prepareDatabase } from '@/db/client';
import { fonts, useStackScreenOptions } from '@/ui/theme';
import { registerPushWorker } from '@/web/pwa';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const scheme = useColorScheme();
  const screenOptions = useStackScreenOptions();
  const [fontsLoaded, fontError] = useFonts({
    [fonts.regular]: BricolageGrotesque_400Regular,
    [fonts.semibold]: BricolageGrotesque_600SemiBold,
    [fonts.bold]: BricolageGrotesque_700Bold,
  });
  const fontsReady = fontsLoaded || fontError != null;
  const [databaseReady, setDatabaseReady] = useState(false);

  useEffect(() => {
    if (!fontsReady) return;
    let cancelled = false;
    prepareDatabase()
      .then(() => {
        if (!cancelled) setDatabaseReady(true);
      })
      .finally(() => {
        if (!cancelled) SplashScreen.hideAsync();
      });
    return () => {
      cancelled = true;
    };
  }, [fontsReady]);

  useEffect(() => {
    if (!databaseReady) {
      return;
    }
    if (Platform.OS === 'web') {
      void registerPushWorker();
    }
    void syncDueSnapshot();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void syncDueSnapshot();
      }
    });
    return () => sub.remove();
  }, [databaseReady]);

  if (!fontsReady || !databaseReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={screenOptions}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="deck/new" options={{ title: 'New deck', presentation: 'card' }} />
        <Stack.Screen name="deck/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="seeds" options={{ title: 'Seeds' }} />
        <Stack.Screen name="discover/[id]" options={{ title: 'Deck' }} />
        <Stack.Screen name="profile" options={{ title: 'Profile' }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
