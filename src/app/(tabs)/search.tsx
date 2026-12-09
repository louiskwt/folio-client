// Public discovery. The pill and seed chips stay; the grid is a masonry of catalog decks.
// HKDSE still opens the bundled seed. Other chips stay quiet.
// Every focus drops the grid and shimmers until the catalog answers.

import { FlashList } from '@shopify/flash-list';
import { router, useFocusEffect } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DiscoveryError, discoveryConfigured, searchPublicDecks, type PublicDeckHit } from '@/api/discovery';
import { DeckTile, tileHeightFor, type DeckTileModel } from '@/ui/deck-tile';
import { useShimmerOpacity } from '@/ui/shimmer';
import { useAppStyles, usePalette, type AppStyles } from '@/ui/theme';

type DiscoveryChip = {
  id: string;
  label: string;
  /** Live seed route when set; otherwise a quiet no-op until that seed exists. */
  opensSeeds: boolean;
};

type SearchTile = DeckTileModel & { creator: string | null };

type SkeletonRow = { kind: 'skeleton'; id: string };
type DeckRow = { kind: 'deck'; tile: SearchTile };
type SearchRow = SkeletonRow | DeckRow;

type Phase = 'off' | 'loading' | 'ready' | 'empty' | 'error' | 'signed-out';

const DISCOVERY_CHIPS: readonly DiscoveryChip[] = [
  { id: 'writing', label: 'Writing', opensSeeds: false },
  { id: 'vocab', label: 'Vocab', opensSeeds: false },
  { id: 'math', label: 'Math', opensSeeds: false },
  { id: 'hkdse', label: 'HKDSE', opensSeeds: true },
];

const SKELETON_ROWS: readonly SkeletonRow[] = [
  { kind: 'skeleton', id: 'skeleton-0' },
  { kind: 'skeleton', id: 'skeleton-1' },
  { kind: 'skeleton', id: 'skeleton-2' },
  { kind: 'skeleton', id: 'skeleton-3' },
  { kind: 'skeleton', id: 'skeleton-4' },
  { kind: 'skeleton', id: 'skeleton-5' },
];

const TILE_PAD = { padding: 6 };
const FILL = { flex: 1 };

function rowKey(item: SearchRow): string {
  return item.kind === 'skeleton' ? item.id : item.tile.id;
}

function rowType(item: SearchRow): string {
  return item.kind;
}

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

const SkeletonTile = memo(function SkeletonTile({
  id,
  columnWidth,
  styles,
  shimmer,
}: {
  id: string;
  columnWidth: number;
  styles: AppStyles;
  shimmer: SharedValue<number>;
}) {
  const pulse = useAnimatedStyle(() => ({ opacity: shimmer.value }));
  return (
    <View style={TILE_PAD}>
      <Animated.View
        accessibilityLabel="Loading public deck"
        style={[styles.tile, { height: tileHeightFor(id, columnWidth), width: '100%' }, pulse]}
      />
    </View>
  );
});

const SearchResult = memo(function SearchResult({
  item,
  styles,
  columnWidth,
  onPress,
}: {
  item: SearchTile;
  styles: AppStyles;
  columnWidth: number;
  onPress: (id: string) => void;
}) {
  return (
    <View style={TILE_PAD}>
      <DeckTile
        item={item}
        styles={styles}
        onPress={onPress}
        height={tileHeightFor(item.id, columnWidth)}
        showMetaOnCover
      />
    </View>
  );
});

export default function SearchScreen() {
  const styles = useAppStyles();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const configured = discoveryConfigured();
  const shimmer = useShimmerOpacity();
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<PublicDeckHit[]>([]);
  const [phase, setPhase] = useState<Phase>(configured ? 'loading' : 'off');
  const [listWidth, setListWidth] = useState(0);
  const requestId = useRef(0);
  const queryRef = useRef('');
  const loadedQuery = useRef<string | null>(null);
  const queryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onChangeQuery = useCallback((next: string) => {
    queryRef.current = next;
    setQuery(next);
  }, []);

  const load = useCallback((nextQuery: string, showShimmer: boolean) => {
    if (!discoveryConfigured()) {
      return;
    }
    const id = requestId.current + 1;
    requestId.current = id;
    if (showShimmer) {
      setHits([]);
      setPhase('loading');
    }
    void searchPublicDecks(nextQuery)
      .then((next) => {
        if (requestId.current !== id) {
          return;
        }
        setHits(next);
        setPhase(next.length === 0 ? 'empty' : 'ready');
      })
      .catch((error: unknown) => {
        if (requestId.current !== id) {
          return;
        }
        setHits([]);
        setPhase(error instanceof DiscoveryError && error.status === 401 ? 'signed-out' : 'error');
      });
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (queryTimer.current) {
        clearTimeout(queryTimer.current);
        queryTimer.current = null;
      }
      const current = queryRef.current;
      loadedQuery.current = current;
      load(current, true);
      return () => {
        if (queryTimer.current) {
          clearTimeout(queryTimer.current);
          queryTimer.current = null;
        }
        requestId.current += 1;
        setHits([]);
        setPhase(discoveryConfigured() ? 'loading' : 'off');
      };
    }, [load]),
  );

  useEffect(() => {
    if (!configured || loadedQuery.current === null || loadedQuery.current === query) {
      return;
    }
    const handle = setTimeout(() => {
      loadedQuery.current = query;
      load(query, false);
    }, 300);
    queryTimer.current = handle;
    return () => {
      clearTimeout(handle);
      if (queryTimer.current === handle) {
        queryTimer.current = null;
      }
    };
  }, [configured, load, query]);

  const catalog = useMemo(() => {
    const tiles: SearchTile[] = [];
    const byId = new Map<string, SearchTile>();
    for (const hit of hits) {
      const tile: SearchTile = {
        id: hit.id,
        title: hit.title,
        cardCount: hit.cardCount,
        coverUri: hit.coverUrl,
        creator: hit.creator ?? null,
      };
      tiles.push(tile);
      byId.set(tile.id, tile);
    }
    return { tiles, byId };
  }, [hits]);

  const openHit = useCallback(
    (id: string) => {
      const tile = catalog.byId.get(id);
      if (!tile) {
        return;
      }
      router.push({
        pathname: '/discover/[id]',
        params: {
          id: tile.id,
          coverUrl: tile.coverUri ?? '',
          creator: tile.creator ?? '',
        },
      });
    },
    [catalog.byId],
  );

  const onChip = useCallback((chip: DiscoveryChip) => {
    if (!chip.opensSeeds) {
      return;
    }
    router.push('/seeds');
  }, []);

  const columnWidth = listWidth > 0 ? (listWidth - 24) / 2 : 160;

  const rows = useMemo<DeckRow[]>(() => {
    const next: DeckRow[] = [];
    for (const tile of catalog.tiles) {
      next.push({ kind: 'deck', tile });
    }
    return next;
  }, [catalog.tiles]);

  const data: readonly SearchRow[] = phase === 'loading' ? SKELETON_ROWS : rows;

  const renderItem = useCallback(
    ({ item }: { item: SearchRow }) => {
      if (item.kind === 'skeleton') {
        return <SkeletonTile id={item.id} columnWidth={columnWidth} styles={styles} shimmer={shimmer} />;
      }
      return <SearchResult item={item.tile} styles={styles} columnWidth={columnWidth} onPress={openHit} />;
    },
    [columnWidth, openHit, shimmer, styles],
  );

  const onListLayout = useCallback((event: { nativeEvent: { layout: { width: number } } }) => {
    const next = event.nativeEvent.layout.width;
    setListWidth((current) => (current === next ? current : next));
  }, []);

  const empty = useMemo(() => {
    if (phase === 'loading' || phase === 'off') {
      return null;
    }
    return (
      <Text style={styles.discoverySoon}>
        {phase === 'signed-out'
          ? 'Sign in from Settings to search public decks.'
          : phase === 'error'
            ? 'Couldn’t reach discovery.'
            : 'No public decks yet.'}
      </Text>
    );
  }, [phase, styles]);

  const intro = (
    <View style={styles.discoveryIntro}>
      <Text style={styles.discoveryTitle}>Find decks and ideas</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.discoveryChipRow}>
        {DISCOVERY_CHIPS.map((chip) => (
          <Chip key={chip.id} chip={chip} styles={styles} onPress={onChip} />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.searchHeader}>
        <TextInput
          accessibilityLabel="Search discovery"
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          onChangeText={onChangeQuery}
          placeholder="Search decks and ideas"
          placeholderTextColor={palette.secondary}
          style={styles.searchPill}
          value={query}
        />
      </View>
      {configured ? (
        <>
          {intro}
          <FlashList
            data={data}
            renderItem={renderItem}
            keyExtractor={rowKey}
            getItemType={rowType}
            masonry
            numColumns={2}
            optimizeItemArrangement
            onLayout={onListLayout}
            contentContainerStyle={styles.masonryContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            ListEmptyComponent={empty}
            extraData={columnWidth}
            accessibilityLabel={phase === 'loading' ? 'Loading public decks' : 'Public decks'}
            style={FILL}
          />
        </>
      ) : (
        <ScrollView contentContainerStyle={styles.discoveryContent} keyboardShouldPersistTaps="handled">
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
      )}
    </View>
  );
}
