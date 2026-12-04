// Library. Reloads from SQLite whenever the screen is focused, so a deck edited underneath is current on the way back.

import { FlashList } from '@shopify/flash-list';
import { router, useFocusEffect } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { createDeck, listDecks, type DeckSummary } from '@/db/decks';
import { Button } from '@/ui/button';
import { useAppStyles, type AppStyles } from '@/ui/theme';

function keyExtractor(item: DeckSummary) {
  return item.id;
}

const LibraryRow = memo(function LibraryRow({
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
  const meta = item.parentTitle ? `${count} · Remix of ${item.parentTitle}` : count;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={handlePress}
      style={({ pressed }) => (pressed ? styles.rowPressed : styles.row)}
    >
      <Text style={styles.rowTitle}>{item.title}</Text>
      <Text style={styles.rowMeta}>{meta}</Text>
    </Pressable>
  );
});

const LibraryHeader = memo(function LibraryHeader({
  styles,
  onCreate,
  onSeeds,
}: {
  styles: AppStyles;
  onCreate: () => void;
  onSeeds: () => void;
}) {
  return (
    <View style={styles.block}>
      <Text style={styles.body}>Private decks on this phone. Studying and export do not use the network.</Text>
      <View style={styles.buttonRow}>
        <Button label="New deck" kind="primary" onPress={onCreate} styles={styles} />
        <Button label="Remix a seed" onPress={onSeeds} styles={styles} />
      </View>
    </View>
  );
});

export default function LibraryScreen() {
  const styles = useAppStyles();
  const [decks, setDecks] = useState<DeckSummary[]>([]);

  const refresh = useCallback(() => {
    setDecks(listDecks());
  }, []);

  useFocusEffect(refresh);

  const openDeck = useCallback((deckId: string) => {
    router.push({ pathname: '/deck/[id]', params: { id: deckId } });
  }, []);

  const create = useCallback(() => {
    const id = createDeck();
    router.push({ pathname: '/deck/[id]', params: { id } });
  }, []);

  const openSeeds = useCallback(() => {
    router.push('/seeds');
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: DeckSummary }) => <LibraryRow item={item} styles={styles} onPress={openDeck} />,
    [openDeck, styles],
  );

  const header = useMemo(
    () => <LibraryHeader styles={styles} onCreate={create} onSeeds={openSeeds} />,
    [create, openSeeds, styles],
  );

  const empty = useMemo(
    () => <Text style={styles.empty}>No decks yet. Write one, or remix the writing list.</Text>,
    [styles],
  );

  return (
    <View style={styles.screen}>
      <FlashList
        style={styles.screen}
        data={decks}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
      />
    </View>
  );
}
