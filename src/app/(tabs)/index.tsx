// Private library: 2-column masonry of portrait deck tiles. Header is Folio + add only.

import { FlashList } from '@shopify/flash-list';
import { router, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Platform, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { syncCoverTones } from '@/db/cover';
import { listDecks, type DeckSummary } from '@/db/decks';
import { listDueDecks } from '@/db/memory';
import { getProfile, type Profile } from '@/db/profile';
import { dueTileLabel, parseDueKind, routeDueNotification } from '@/domain';
import { Button } from '@/ui/button';
import { DeckTile, tileHeightFor } from '@/ui/deck-tile';
import { HomeProfile } from '@/ui/home-profile';
import { IconButton } from '@/ui/icon-button';
import { useAppStyles, type AppStyles } from '@/ui/theme';
import { listenForDueMessage } from '@/web/pwa';

const folioMark = require('../../../assets/images/folio-mark.png');

function keyExtractor(item: DeckSummary) {
  return item.id;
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
      <DeckTile
        item={{
          ...item,
          dueLabel: dueTileLabel(item.practiceWaiting, item.reviewWaiting),
        }}
        styles={styles}
        onPress={onPress}
        height={tileHeightFor(item.id, columnWidth)}
        showMetaOnCover
      />
    </View>
  );
});

export default function HomeScreen() {
  const styles = useAppStyles();
  const insets = useSafeAreaInsets();
  const { due: dueParam } = useLocalSearchParams<{ due?: string }>();
  const [decks, setDecks] = useState<DeckSummary[]>([]);
  const [profile, setProfile] = useState<Profile>(() => getProfile());
  const [listWidth, setListWidth] = useState(0);
  const [caughtUp, setCaughtUp] = useState(false);

  useEffect(() => {
    const due = Array.isArray(dueParam) ? dueParam[0] : dueParam;
    if (!due) {
      return;
    }
    const kind = parseDueKind(due);
    if (!kind) {
      return;
    }
    const route = routeDueNotification(kind, listDueDecks());
    if (route.type === 'session') {
      router.replace({ pathname: '/deck/[id]/session', params: { id: route.deckId, kind: route.sessionKind } });
      return;
    }
    setCaughtUp(route.type === 'caught-up');
    router.replace('/');
  }, [dueParam]);

  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }
    return listenForDueMessage((kind) => {
      const parsed = parseDueKind(kind);
      if (!parsed) {
        return;
      }
      const route = routeDueNotification(parsed, listDueDecks());
      if (route.type === 'session') {
        router.push({ pathname: '/deck/[id]/session', params: { id: route.deckId, kind: route.sessionKind } });
        return;
      }
      setCaughtUp(route.type === 'caught-up');
    });
  }, []);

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
      {caughtUp ? (
        <Text style={[styles.meta, styles.homeCaughtUp]}>You're caught up.</Text>
      ) : null}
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
