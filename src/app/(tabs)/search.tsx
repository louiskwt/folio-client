// Empty discovery shell: search field + seed chips. Private decks stay on Home.
// Chip labels match the build guide; only HKDSE opens the live seed remix flow.

import { router, useFocusEffect } from 'expo-router';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  discoveryConfigured,
  fetchPublicDeck,
  searchPublicDecks,
  syncLocalPublicDecks,
  whenCatalogQuiet,
  type PublicDeckHit,
} from '@/api/discovery';
import { hasSession } from '@/api/session';
import { copyImportedDeck } from '@/db/decks';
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
  const [tag, setTag] = useState<string | undefined>(undefined);
  const [hits, setHits] = useState<PublicDeckHit[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [session, setSession] = useState<'unknown' | 'in' | 'out'>('unknown');
  const [focusTick, setFocusTick] = useState(0);
  const configured = discoveryConfigured();
  const typedQuery = useRef(query);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      hasSession().then((signedIn) => {
        if (cancelled) {
          return;
        }
        setSession(signedIn ? 'in' : 'out');
        if (signedIn) {
          setFocusTick((tick) => tick + 1);
        }
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  useEffect(() => {
    if (!configured || session !== 'in') {
      return;
    }
    let cancelled = false;
    const queryEdited = typedQuery.current !== query;
    typedQuery.current = query;
    const timer = setTimeout(() => {
      void (async () => {
        if (!queryEdited) {
          syncLocalPublicDecks();
          await whenCatalogQuiet();
        }
        if (cancelled) {
          return;
        }
        try {
          const next = await searchPublicDecks(query, tag);
          if (cancelled) {
            return;
          }
          setHits(next);
          setStatus(next.length === 0 ? 'No public decks match.' : null);
        } catch {
          if (cancelled) {
            return;
          }
          const signedIn = await hasSession();
          if (cancelled) {
            return;
          }
          setHits([]);
          setSession(signedIn ? 'in' : 'out');
          setStatus(signedIn ? 'Couldn’t reach discovery.' : null);
        }
      })();
    }, queryEdited ? 300 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [configured, focusTick, query, session, tag]);

  const onChip = useCallback((chip: DiscoveryChip) => {
    if (chip.opensSeeds) {
      router.push('/seeds');
      return;
    }
    if (!discoveryConfigured()) {
      return;
    }
    setTag((current) => (current === chip.label ? undefined : chip.label));
  }, []);

  const openHit = useCallback(async (hit: PublicDeckHit) => {
    try {
      const deck = await fetchPublicDeck(hit.id);
      const id = copyImportedDeck(deck);
      router.push({ pathname: '/deck/[id]', params: { id } });
    } catch {
      setStatus('Couldn’t copy that deck onto this phone.');
    }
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
        {!configured ? (
          <>
            <Text style={styles.discoverySoon}>Discover public decks soon</Text>
            <View style={styles.discoveryGhostRow}>
              <View style={styles.discoveryGhostTile} />
              <View style={styles.discoveryGhostTile} />
            </View>
          </>
        ) : session === 'out' ? (
          <Text style={styles.discoverySoon}>Sign in from Settings to search public decks.</Text>
        ) : session === 'in' ? (
          <View style={{ gap: 12 }}>
            {tag ? <Text style={styles.meta}>Tag · {tag}</Text> : null}
            {status ? <Text style={styles.discoverySoon}>{status}</Text> : null}
            {hits.map((hit) => (
              <Pressable key={hit.id} accessibilityRole="button" onPress={() => void openHit(hit)} style={styles.row}>
                <Text style={styles.rowTitle}>{hit.title}</Text>
                <Text style={styles.meta}>
                  {`${hit.cardCount === 1 ? '1 card' : `${hit.cardCount} cards`}${hit.tags.length > 0 ? ` · ${hit.tags.join(', ')}` : ''}`}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
