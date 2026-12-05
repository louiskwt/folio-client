// Root stack: library, seeds, and the deck stack.
// Fonts load before the splash hides, then the database opens so the library can read it synchronously on focus.
// Deck screens have their own stack in deck/[id]/_layout.tsx, and this layout hides the header for that path.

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
import { useColorScheme } from 'react-native';

import { prepareDatabase } from '@/db/client';
import { fonts, useStackScreenOptions } from '@/ui/theme';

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

  if (!fontsReady || !databaseReady) return null;

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={screenOptions}>
        <Stack.Screen name="index" options={{ title: 'Folio' }} />
        <Stack.Screen name="seeds" options={{ title: 'Seeds' }} />
        <Stack.Screen name="deck/[id]" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}
