// Local deck title filter + path to remix seeds. No public feed.

import { FlashList } from '@shopify/flash-list';
import { router, useFocusEffect } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { listDecks, type DeckSummary } from '@/db/decks';
import { Button } from '@/ui/button';
import { useAppStyles, type AppStyles } from '@/ui/theme';

function keyExtractor(item: DeckSummary) {
  return item.id;
}

const SearchRow = memo(function SearchRow({
  item,
  styles,
  onPress,
}: {
  item: DeckSummary;
  styles: AppStyles;
  onPress: (id: string) => void;
}) {
  const handlePress = useCallback(() => {
    onPress(item.id);
  }, [item.id, onPress]);
  const count = `${item.cardCount} ${item.cardCount === 1 ? 'card' : 'cards'}`;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={handlePress}
      style={({ pressed }) => (pressed ? styles.rowPressed : styles.row)}
    >
      <Text style={styles.rowTitle}>{item.title}</Text>
      <Text style={styles.rowMeta}>{count}</Text>
    </Pressable>
  );
});

export default function SearchScreen() {
  const styles = useAppStyles();
  const insets = useSafeAreaInsets();
  const [decks, setDecks] = useState<DeckSummary[]>([]);
  const [query, setQuery] = useState('');

  const refresh = useCallback(() => {
    setDecks(listDecks());
  }, []);

  useFocusEffect(refresh);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return decks;
    const matches: DeckSummary[] = [];
    for (const deck of decks) {
      if (deck.title.toLowerCase().includes(needle)) {
        matches.push(deck);
      }
    }
    return matches;
  }, [decks, query]);

  const openDeck = useCallback((deckId: string) => {
    router.push({ pathname: '/deck/[id]', params: { id: deckId } });
  }, []);

  const openSeeds = useCallback(() => {
    router.push('/seeds');
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: DeckSummary }) => <SearchRow item={item} styles={styles} onPress={openDeck} />,
    [openDeck, styles],
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={[styles.homeHeader, { justifyContent: 'flex-start' }]}>
        <Text style={styles.brandTitle}>Search</Text>
      </View>
      <View style={styles.listContent}>
        <TextInput
          accessibilityLabel="Search decks"
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          onChangeText={setQuery}
          placeholder="Find a deck"
          placeholderTextColor={styles.meta.color}
          style={styles.input}
          value={query}
        />
        <View style={{ height: 12 }} />
        <Button label="Remix a seed" onPress={openSeeds} styles={styles} />
        <View style={{ height: 16 }} />
      </View>
      <FlashList
        data={filtered}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={<Text style={styles.empty}>No decks match.</Text>}
        keyboardShouldPersistTaps="handled"
      />
    </View>
  );
}
