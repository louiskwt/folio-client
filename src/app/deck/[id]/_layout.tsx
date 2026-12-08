// Nested stack for one deck. Titles here are the ones on screen; the root layout hides its header for deck/[id].

import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/ui/theme';

export default function DeckLayout() {
  const screenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="index" options={{ title: 'Deck' }} />
      <Stack.Screen name="recipe" options={{ title: 'Recipe' }} />
      <Stack.Screen name="session" options={{ title: 'Session' }} />
      <Stack.Screen name="schedule" options={{ title: 'Schedule' }} />
      <Stack.Screen name="export" options={{ title: 'Export' }} />
      <Stack.Screen name="card/[cardId]" options={{ headerShown: false }} />
    </Stack>
  );
}
