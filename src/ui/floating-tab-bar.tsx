import type { BottomTabBarProps } from 'expo-router/build/react-navigation/bottom-tabs/types';
import { SymbolView } from 'expo-symbols';
import { Pressable, Text, View } from 'react-native';

import { useAppStyles, usePalette } from './theme';

const TAB_META: Record<string, { label: string; symbol: string; fallback: string }> = {
  index: { label: 'Home', symbol: 'house.fill', fallback: '⌂' },
  search: { label: 'Search', symbol: 'magnifyingglass', fallback: '⌕' },
  settings: { label: 'Settings', symbol: 'gearshape', fallback: '⚙' },
};

export function FloatingTabBar({ state, descriptors, navigateToTab, insets }: BottomTabBarProps) {
  const styles = useAppStyles();
  const palette = usePalette();

  return (
    <View style={[styles.tabBar, { bottom: Math.max(insets.bottom, 12) }]} pointerEvents="box-none">
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const meta = TAB_META[route.name] ?? { label: route.name, symbol: 'circle', fallback: '•' };
        const { options } = descriptors[route.key];
        const label =
          typeof options.title === 'string' ? options.title : (meta.label as string);
        const color = focused ? palette.tabActive : palette.tabInactive;

        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityState={focused ? { selected: true } : {}}
            accessibilityLabel={label}
            onPress={() => {
              if (!focused) {
                navigateToTab(route.key);
              }
            }}
            style={styles.tabItem}
          >
            <SymbolView
              name={meta.symbol as 'house.fill'}
              size={22}
              tintColor={color}
              weight={focused ? 'semibold' : 'regular'}
              fallback={<Text style={{ color, fontSize: 18 }}>{meta.fallback}</Text>}
            />
            <Text style={[styles.tabLabel, focused ? styles.tabLabelActive : styles.tabLabelInactive]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
