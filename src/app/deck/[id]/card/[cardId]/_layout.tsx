import { Stack } from 'expo-router';

import { useStackScreenOptions } from '@/ui/theme';

export default function CardLayout() {
  const screenOptions = useStackScreenOptions();
  return (
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="index" options={{ title: 'Edit card' }} />
      <Stack.Screen name="preview" options={{ title: 'Preview' }} />
    </Stack>
  );
}
