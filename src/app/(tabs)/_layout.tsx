// Floating Home / Search / Settings pill. Default tab chrome is hidden.

import { Tabs } from 'expo-router';

import { FloatingTabBar } from '@/ui/floating-tab-bar';
import { useStackScreenOptions } from '@/ui/theme';

export default function TabsLayout() {
  const screenOptions = useStackScreenOptions();

  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        ...screenOptions,
        headerShown: false,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="search" options={{ title: 'Search' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}
