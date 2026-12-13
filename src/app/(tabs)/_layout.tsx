// Home and Settings. Chrome is the Home header, not a tab bar.

import { Tabs } from 'expo-router';

import { useStackScreenOptions } from '@/ui/theme';

export default function TabsLayout() {
  const screenOptions = useStackScreenOptions();

  return (
    <Tabs
      tabBar={() => null}
      screenOptions={{
        ...screenOptions,
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
