// Public discovery. The pill stays. The grid is a masonry of catalog decks.
// HKDSE opens the bundled seed. The other chips filter by tag.
// Every signed-in visit drops the grid, publishes local public decks, and shimmers until the catalog answers.

import { FlashList } from '@shopify/flash-list';
import { router, useFocusEffect } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DiscoveryError, discoveryConfigured, searchPublicDecks, syncLocalPublicDecks, whenCatalogQuiet, type PublicDeckHit } from '@/api/discovery';
import { hasSession } from '@/api/session';
import { DeckTile, tileHeightFor, type DeckTileModel } from '@/ui/deck-tile';
import { useShimmerOpacity } from '@/ui/shimmer';
import { useAppStyles, usePalette, type AppStyles } from '@/ui/theme';

type DiscoveryChip = {
  id: string;
  label: string;
  /** Live seed route when set; otherwise the chip filters the catalog by its label. */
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

function catalogKey(query: string, tag: string | undefined): string {
  return `${tag ?? ''}\n${query}`;
}

const Chip = memo(function Chip({
  chip,
  selected,
  styles,
  onPress,
}: {
  chip: DiscoveryChip;
  selected: boolean;
  styles: AppStyles;
  onPress: (chip: DiscoveryChip) => void;
}) {
  const handlePress = useCallback(() => onPress(chip), [chip, onPress]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.discoveryChip,
        selected || (pressed && chip.opensSeeds) ? styles.discoveryChipPressed : undefined,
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
  const [tag, setTag] = useState<string | undefined>(undefined);
  const [hits, setHits] = useState<PublicDeckHit[]>([]);
  const [phase, setPhase] = useState<Phase>(configured ? 'loading' : 'off');
  const [listWidth, setListWidth] = useState(0);
  const requestId = useRef(0);
  const queryRef = useRef('');
  const tagRef = useRef<string | undefined>(undefined);
  const loadedKey = useRef<string | null>(null);
  const signedIn = useRef(false);
  const queryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onChangeQuery = useCallback((next: string) => {
    queryRef.current = next;
    setQuery(next);
  }, []);

  const load = useCallback((nextQuery: string, nextTag: string | undefined, showShimmer: boolean) => {
    if (!discoveryConfigured()) {
      return;
    }
    const id = requestId.current + 1;
    requestId.current = id;
    if (showShimmer) {
      setHits([]);
      setPhase('loading');
      syncLocalPublicDecks();
    }
    const ready = showShimmer ? whenCatalogQuiet() : Promise.resolve();
    void ready
      .then(() => {
        if (requestId.current !== id) {
          return null;
        }
        return searchPublicDecks(nextQuery, nextTag);
      })
      .then((next) => {
        if (next === null || requestId.current !== id) {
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
        if (error instanceof DiscoveryError && error.status === 401) {
          signedIn.current = false;
          setPhase('signed-out');
          return;
        }
        setPhase('error');
      });
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (queryTimer.current) {
        clearTimeout(queryTimer.current);
        queryTimer.current = null;
      }
      if (!discoveryConfigured()) {
        return;
      }
      let cancelled = false;
      void hasSession().then((present) => {
        if (cancelled) {
          return;
        }
        signedIn.current = present;
        if (!present) {
          requestId.current += 1;
          setHits([]);
          setPhase('signed-out');
          loadedKey.current = null;
          return;
        }
        const currentQuery = queryRef.current;
        const currentTag = tagRef.current;
        loadedKey.current = catalogKey(currentQuery, currentTag);
        load(currentQuery, currentTag, true);
      });
      return () => {
        cancelled = true;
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
    if (!configured || !signedIn.current) {
      return;
    }
    const key = catalogKey(query, tag);
    if (loadedKey.current === null || loadedKey.current === key) {
      return;
    }
    const handle = setTimeout(() => {
      loadedKey.current = key;
      load(query, tag, false);
    }, 300);
    queryTimer.current = handle;
    return () => {
      clearTimeout(handle);
      if (queryTimer.current === handle) {
        queryTimer.current = null;
      }
    };
  }, [configured, load, query, tag]);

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
    if (chip.opensSeeds) {
      router.push('/seeds');
      return;
    }
    if (!discoveryConfigured()) {
      return;
    }
    const next = tagRef.current === chip.label ? undefined : chip.label;
    tagRef.current = next;
    setTag(next);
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
    if (phase === 'loading' || phase === 'off' || phase === 'ready') {
      return null;
    }
    const message =
      phase === 'signed-out'
        ? 'Sign in from Settings to search public decks.'
        : phase === 'error'
          ? 'Couldn’t reach discovery.'
          : query.trim() || tag
            ? 'No public decks match.'
            : 'No public decks yet.';
    return <Text style={styles.discoverySoon}>{message}</Text>;
  }, [phase, query, styles, tag]);

  const chips = (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.discoveryChipRow}>
      {DISCOVERY_CHIPS.map((chip) => (
        <Chip key={chip.id} chip={chip} selected={tag === chip.label} styles={styles} onPress={onChip} />
      ))}
    </ScrollView>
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
          <View style={styles.discoveryIntro}>
            <Text style={styles.discoveryTitle}>Find decks and ideas</Text>
            {chips}
          </View>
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
          {chips}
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
