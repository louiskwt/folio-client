import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Text, useColorScheme, View } from 'react-native';

import { prepareDatabase } from '@/db/client';
import '@/ui/document';
import { useAppStyles, useStackScreenOptions } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const scheme = useColorScheme();
  const styles = useAppStyles();
  const screenOptions = useStackScreenOptions();
  const [ready, setReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    prepareDatabase()
      .then(() => {
        if (!cancelled) {
          setReady(true);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setDbError(error instanceof Error ? error.message : 'The library could not be opened.');
        }
      })
      .finally(() => {
        SplashScreen.hideAsync();
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (dbError) {
    return (
      <View style={styles.screen}>
        <View style={styles.listContent}>
          <Text style={styles.body}>{dbError}</Text>
        </View>
      </View>
    );
  }

  if (!ready) {
    return <View style={styles.screen} />;
  }

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={screenOptions}>
        <Stack.Screen name="index" options={{ title: 'Folio' }} />
        <Stack.Screen name="seeds" options={{ title: 'Seeds' }} />
        <Stack.Screen name="piece/[id]" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}
