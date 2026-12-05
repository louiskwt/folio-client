// Empty discovery shell: search field + seed chips. Private decks stay on Home.
// Chip labels match the build guide; only HKDSE opens the live seed remix flow.

import { router } from 'expo-router';
import { memo, useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppStyles, usePalette, type AppStyles } from '@/ui/theme';

type DiscoveryChip = {
  id: string;
  label: string;
  /** Live seed route when set; otherwise a quiet no-op until that seed exists. */
  opensSeeds: boolean;
};

const DISCOVERY_CHIPS: readonly DiscoveryChip[] = [
  { id: 'writing', label: 'Writing', opensSeeds: false },
  { id: 'vocab', label: 'Vocab', opensSeeds: false },
  { id: 'math', label: 'Math', opensSeeds: false },
  { id: 'hkdse', label: 'HKDSE', opensSeeds: true },
];

const Chip = memo(function Chip({
  chip,
  styles,
  onPress,
}: {
  chip: DiscoveryChip;
  styles: AppStyles;
  onPress: (chip: DiscoveryChip) => void;
}) {
  const handlePress = useCallback(() => onPress(chip), [chip, onPress]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !chip.opensSeeds }}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.discoveryChip,
        pressed && chip.opensSeeds ? styles.discoveryChipPressed : undefined,
      ]}
    >
      <Text style={styles.discoveryChipText}>{chip.label}</Text>
    </Pressable>
  );
});

export default function SearchScreen() {
  const styles = useAppStyles();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  const onChip = useCallback((chip: DiscoveryChip) => {
    if (!chip.opensSeeds) return;
    router.push('/seeds');
  }, []);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.searchHeader}>
        <TextInput
          accessibilityLabel="Search discovery"
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          onChangeText={setQuery}
          placeholder="Search decks and ideas"
          placeholderTextColor={palette.secondary}
          style={styles.searchPill}
          value={query}
        />
      </View>
      <ScrollView
        contentContainerStyle={styles.discoveryContent}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.discoveryTitle}>Find decks and ideas</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.discoveryChipRow}
        >
          {DISCOVERY_CHIPS.map((chip) => (
            <Chip key={chip.id} chip={chip} styles={styles} onPress={onChip} />
          ))}
        </ScrollView>
        <Text style={styles.discoverySoon}>Discover public decks soon</Text>
        <View style={styles.discoveryGhostRow}>
          <View style={styles.discoveryGhostTile} />
          <View style={styles.discoveryGhostTile} />
        </View>
      </ScrollView>
    </View>
  );
}
