// Root stack: library, seeds, and the deck stack.
// Opening the database here lets the library read it synchronously on focus.
// Deck screens have their own stack in deck/[id]/_layout.tsx, and this layout hides the header for that path.

import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { getDatabase } from '@/db/client';
import { useStackScreenOptions } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const scheme = useColorScheme();
  const screenOptions = useStackScreenOptions();

  useEffect(() => {
    try {
      getDatabase();
    } finally {
      SplashScreen.hideAsync();
    }
  }, []);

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
