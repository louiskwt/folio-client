import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/ui/theme';

export default function PieceLayout() {
  const screenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="index" options={{ title: 'Piece' }} />
      <Stack.Screen name="recipe" options={{ title: 'Recipe' }} />
      <Stack.Screen name="session" options={{ title: 'Session' }} />
      <Stack.Screen name="export" options={{ title: 'Export' }} />
      <Stack.Screen name="row/[rowId]" options={{ title: 'Row' }} />
    </Stack>
  );
}
