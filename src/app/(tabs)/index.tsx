// Private library: due-led masonry of typed deck plates. Header is Folio + settings + add.

import { FlashList } from '@shopify/flash-list';
import { router, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { syncCoverTones } from '@/db/cover';
import { listDecks, type DeckSummary } from '@/db/decks';
import { listDueDecks } from '@/db/memory';
import { dueTileLabel, parseDueKind, routeDueNotification } from '@/domain';
import { coverForSeed } from '@/seeds/covers';
import { publicThemeDecks } from '@/seeds/public-catalog';
import { DeckTile, tileHeightFor } from '@/ui/deck-tile';
import { IconButton } from '@/ui/icon-button';
import { useAppStyles, type AppStyles } from '@/ui/theme';
import { listenForDueMessage } from '@/web/pwa';

const folioMark = require('../../../assets/images/folio-mark.png');

function keyExtractor(item: DeckSummary) {
  return item.id;
}

function columnsFor(width: number) {
  if (width >= 1040) return 4;
  if (width >= 720) return 3;
  return 2;
}

function isDue(item: DeckSummary) {
  return item.practiceWaiting > 0 || item.reviewWaiting > 0;
}

type EmptyItem =
  | { kind: 'new'; id: 'new' }
  | { kind: 'public'; id: string; title: string; cardCount: number };

const EMPTY_SHELF: EmptyItem[] = [{ kind: 'new', id: 'new' }];
for (const deck of publicThemeDecks) {
  EMPTY_SHELF.push({ kind: 'public', id: deck.id, title: deck.title, cardCount: deck.cardCount });
}

function emptyKey(item: EmptyItem) {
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
  const due = isDue(item);
  const seedCover = item.coverUri ? null : coverForSeed(item.parentId);
  return (
    <View style={{ padding: 6 }}>
      <DeckTile
        item={{
          ...item,
          dueLabel: dueTileLabel(item.practiceWaiting, item.reviewWaiting),
          coverSource: seedCover?.source ?? null,
          coverTone: item.coverUri ? item.coverTone : seedCover?.tone ?? item.coverTone,
        }}
        styles={styles}
        onPress={onPress}
        height={tileHeightFor(item.id, columnWidth, due)}
        showMetaOnCover
        lead={due}
      />
    </View>
  );
});

export default function HomeScreen() {
  const styles = useAppStyles();
  const insets = useSafeAreaInsets();
  const { due: dueParam } = useLocalSearchParams<{ due?: string }>();
  const [decks, setDecks] = useState<DeckSummary[]>([]);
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

  const ordered = useMemo(() => {
    const due: DeckSummary[] = [];
    const rest: DeckSummary[] = [];
    for (const deck of decks) {
      if (isDue(deck)) due.push(deck);
      else rest.push(deck);
    }
    return due.concat(rest);
  }, [decks]);

  const openDeck = useCallback((deckId: string) => {
    router.push({ pathname: '/deck/[id]', params: { id: deckId } });
  }, []);

  const openSetup = useCallback(() => {
    router.push('/deck/new');
  }, []);

  const openPublic = useCallback(() => {
    router.push('/public' as Href);
  }, []);

  const openPublicDeck = useCallback((id: string) => {
    router.push(`/public/${id}` as Href);
  }, []);

  const numColumns = columnsFor(listWidth);
  const columnWidth = listWidth > 0 ? (listWidth - 24) / numColumns : 160;

  const renderItem = useCallback(
    ({ item }: { item: DeckSummary }) => (
      <HomeTile item={item} styles={styles} columnWidth={columnWidth} onPress={openDeck} />
    ),
    [columnWidth, openDeck, styles],
  );

  const renderEmpty = useCallback(
    ({ item }: { item: EmptyItem }) => {
      if (item.kind === 'new') {
        return (
          <View style={{ padding: 6 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="New deck"
              onPress={openSetup}
              style={[styles.tile, { height: tileHeightFor('new', columnWidth, true) }]}
            >
              <View style={[styles.tileTitleOnly, { aspectRatio: undefined, flex: 1 }]}>
                <Text style={styles.tileTitle}>New deck</Text>
                <Text style={styles.tileMeta}>Start a private shelf</Text>
              </View>
            </Pressable>
          </View>
        );
      }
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
            onPress={openPublicDeck}
            height={tileHeightFor(item.id, columnWidth)}
            showMetaOnCover
          />
        </View>
      );
    },
    [columnWidth, openPublicDeck, openSetup, styles],
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View
        style={styles.pageShell}
        onLayout={(event) => {
          const width = event.nativeEvent.layout.width;
          if (width !== listWidth) setListWidth(width);
        }}
      >
        <View style={styles.homeHeader}>
          <View style={styles.brandRow} accessibilityRole="header">
            <Image source={folioMark} style={styles.brandMark} accessibilityIgnoresInvertColors />
            <Text style={styles.brandTitle}>Folio</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <IconButton
              accessibilityLabel="Settings"
              symbol="gearshape"
              fallback="⚙"
              onPress={() => router.push('/settings')}
              styles={styles}
            />
            <IconButton accessibilityLabel="New deck" symbol="plus" fallback="+" onPress={openSetup} styles={styles} />
          </View>
        </View>
        {caughtUp ? <Text style={[styles.meta, styles.homeCaughtUp]}>You're caught up.</Text> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Public decks"
          onPress={openPublic}
          style={{ paddingHorizontal: 20, paddingBottom: 8, gap: 2 }}
        >
          <Text style={styles.rowTitle}>Public decks</Text>
          <Text style={styles.meta}>Theme vocabulary available to everyone</Text>
        </Pressable>
        {ordered.length === 0 ? (
          <FlashList
            key={`empty-${numColumns}`}
            data={EMPTY_SHELF}
            renderItem={renderEmpty}
            keyExtractor={emptyKey}
            masonry
            numColumns={numColumns}
            optimizeItemArrangement
            ListHeaderComponent={
              <Text style={[styles.meta, { paddingHorizontal: 6, paddingBottom: 4 }]}>
                Public theme decks. Open one to read it, then add a private copy to study.
              </Text>
            }
            contentContainerStyle={styles.masonryContent}
            keyboardShouldPersistTaps="handled"
          />
        ) : (
          <FlashList
            key={numColumns}
            data={ordered}
            renderItem={renderItem}
            keyExtractor={keyExtractor}
            masonry
            numColumns={numColumns}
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
    </View>
  );
}
