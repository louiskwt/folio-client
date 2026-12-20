// Public theme decks shipped with the app. Every install can open them.
// Adding one copies a private study deck onto this device.

import { FlashList } from '@shopify/flash-list';
import { router, type Href } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { coverForSeed } from '@/seeds/covers';
import { publicThemeDecks, type PublicDeckSummary } from '@/seeds/public-catalog';
import { DeckTile, tileHeightFor } from '@/ui/deck-tile';
import { useAppStyles, type AppStyles } from '@/ui/theme';

function columnsFor(width: number) {
  if (width >= 1040) return 4;
  if (width >= 720) return 3;
  return 2;
}

function keyExtractor(item: PublicDeckSummary) {
  return item.id;
}

const PublicTile = memo(function PublicTile({
  item,
  styles,
  columnWidth,
  onPress,
}: {
  item: PublicDeckSummary;
  styles: AppStyles;
  columnWidth: number;
  onPress: (id: string) => void;
}) {
  const seedCover = coverForSeed(item.id);
  return (
    <View style={{ padding: 6 }}>
      <DeckTile
        item={{
          id: item.id,
          title: item.title,
          cardCount: item.cardCount,
          coverUri: null,
          coverSource: seedCover?.source ?? null,
          coverTone: seedCover?.tone ?? null,
        }}
        styles={styles}
        onPress={onPress}
        height={tileHeightFor(item.id, columnWidth)}
        showMetaOnCover
      />
      <Text style={[styles.meta, { paddingTop: 6 }]} numberOfLines={2}>
        Public · {item.summary}
      </Text>
    </View>
  );
});

export default function PublicDecksScreen() {
  const styles = useAppStyles();
  const [listWidth, setListWidth] = useState(0);
  const numColumns = columnsFor(listWidth);
  const columnWidth = listWidth > 0 ? (listWidth - 24) / numColumns : 160;

  const openDeck = useCallback((id: string) => {
    router.push(`/public/${id}` as Href);
  }, []);

  const openWriting = useCallback(() => {
    router.push('/seeds');
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: PublicDeckSummary }) => (
      <PublicTile item={item} styles={styles} columnWidth={columnWidth} onPress={openDeck} />
    ),
    [columnWidth, openDeck, styles],
  );

  const header = useMemo(
    () => (
      <View style={{ paddingHorizontal: 6, paddingBottom: 8, gap: 6 }}>
        <Text style={styles.rowTitle}>Public decks</Text>
        <Text style={styles.body}>
          Theme vocabulary available to everyone who opens Folio. Open a deck to read it, then add a private copy to
          study.
        </Text>
      </View>
    ),
    [styles.body, styles.rowTitle],
  );

  const footer = useMemo(
    () => (
      <View style={{ paddingHorizontal: 6, paddingTop: 12, paddingBottom: 24, gap: 8 }}>
        <Text style={styles.meta}>HKDSE writing lexis stays a seed list you can remix.</Text>
        <Pressable accessibilityRole="button" onPress={openWriting}>
          <Text style={styles.rowTitle}>Open HKDSE writing</Text>
        </Pressable>
      </View>
    ),
    [openWriting, styles.meta, styles.rowTitle],
  );

  return (
    <View style={styles.screen}>
      <View
        style={styles.pageShell}
        onLayout={(event) => {
          const width = event.nativeEvent.layout.width;
          if (width !== listWidth) setListWidth(width);
        }}
      >
        <FlashList
          key={numColumns}
          data={publicThemeDecks}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          masonry
          numColumns={numColumns}
          optimizeItemArrangement
          ListHeaderComponent={header}
          ListFooterComponent={footer}
          contentContainerStyle={styles.masonryContent}
        />
      </View>
    </View>
  );
}
