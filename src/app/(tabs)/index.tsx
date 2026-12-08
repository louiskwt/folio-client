// Private library: 2-column masonry of portrait deck tiles. Header is Folio + add only.

import { FlashList } from '@shopify/flash-list';
import { router, useFocusEffect, type Href } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { syncCoverTones } from '@/db/cover';
import { listDecks, type DeckSummary } from '@/db/decks';
import { getProfile, type Profile } from '@/db/profile';
import { Button } from '@/ui/button';
import { DeckTile } from '@/ui/deck-tile';
import { HomeProfile } from '@/ui/home-profile';
import { IconButton } from '@/ui/icon-button';
import { useAppStyles, type AppStyles } from '@/ui/theme';

const folioMark = require('../../../assets/images/folio-mark.png');

function keyExtractor(item: DeckSummary) {
  return item.id;
}

/** Stagger portrait heights so two columns read as masonry without loading cover dimensions. */
function tileHeightFor(id: string, columnWidth: number): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash + id.charCodeAt(i) * (i + 1)) % 5;
  }
  const ratios = [1.25, 1.35, 1.45, 1.55, 1.65];
  return Math.round(columnWidth * ratios[hash]);
}

const HomeTile = memo(function HomeTile({
  item,
  styles,
  columnWidth,
  onPress,
}: {
  item: DeckSummary;
  styles: AppStyles;
  columnWidth: number;
  onPress: (id: string) => void;
}) {
  return (
    <View style={{ padding: 6 }}>
      <DeckTile item={item} styles={styles} onPress={onPress} height={tileHeightFor(item.id, columnWidth)} />
    </View>
  );
});

export default function HomeScreen() {
  const styles = useAppStyles();
  const insets = useSafeAreaInsets();
  const [decks, setDecks] = useState<DeckSummary[]>([]);
  const [profile, setProfile] = useState<Profile>(() => getProfile());
  const [listWidth, setListWidth] = useState(0);

  useFocusEffect(
    useCallback(() => {
      const next = listDecks();
      setDecks(next);
      setProfile(getProfile());
      let cancelled = false;
      void syncCoverTones(next).then((changed) => {
        if (!cancelled && changed) {
          setDecks(listDecks());
        }
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const openDeck = useCallback((deckId: string) => {
    router.push({ pathname: '/deck/[id]', params: { id: deckId } });
  }, []);

  const openSetup = useCallback(() => {
    router.push('/deck/new');
  }, []);

  const columnWidth = listWidth > 0 ? (listWidth - 24) / 2 : 160;

  const renderItem = useCallback(
    ({ item }: { item: DeckSummary }) => (
      <HomeTile item={item} styles={styles} columnWidth={columnWidth} onPress={openDeck} />
    ),
    [columnWidth, openDeck, styles],
  );

  const empty = useMemo(
    () => (
      <View style={styles.emptyCenter}>
        <Text style={styles.emptyTitle}>No decks yet</Text>
        <Button label="New deck" kind="primary" onPress={openSetup} styles={styles} />
      </View>
    ),
    [openSetup, styles],
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.homeHeader}>
        <View style={styles.brandRow} accessibilityRole="header">
          <Image source={folioMark} style={styles.brandMark} accessibilityIgnoresInvertColors />
          <Text style={styles.brandTitle}>Folio</Text>
        </View>
        <IconButton accessibilityLabel="New deck" symbol="plus" fallback="+" onPress={openSetup} styles={styles} />
      </View>
      <HomeProfile
        profile={profile}
        deckCount={decks.length}
        styles={styles}
        onPress={() => router.push('/profile' as Href)}
      />
      {decks.length === 0 ? (
        empty
      ) : (
        <FlashList
          data={decks}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          masonry
          numColumns={2}
          optimizeItemArrangement
          onLayout={(event) => {
            const width = event.nativeEvent.layout.width;
            if (width !== listWidth) setListWidth(width);
          }}
          contentContainerStyle={styles.masonryContent}
          keyboardShouldPersistTaps="handled"
        />
      )}
    </View>
  );
}
