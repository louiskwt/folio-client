// One public theme deck. The cards stay in the bundle until the learner adds a private copy.

import { FlashList } from '@shopify/flash-list';
import { router, Stack, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { deckIdForParent, remixSeed } from '@/db/decks';
import { edbThemeSeeds } from '@/seeds/edb';
import type { SeedList } from '@/seeds/types';
import { Button } from '@/ui/button';
import { routeParam } from '@/ui/route-param';
import { useAppStyles, type AppStyles } from '@/ui/theme';

const seedsById = new Map<string, SeedList>();
for (const seed of edbThemeSeeds) {
  seedsById.set(seed.id, seed);
}

type PublicCard = {
  id: string;
  word: string;
  meaning: string;
  level: string;
};

function keyExtractor(item: PublicCard) {
  return item.id;
}

const CardRow = memo(function CardRow({ item, styles }: { item: PublicCard; styles: AppStyles }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowTitle}>{item.word}</Text>
      <Text style={styles.body}>{item.meaning}</Text>
      {item.level ? <Text style={styles.rowMeta}>{item.level}</Text> : null}
    </View>
  );
});

export default function PublicDeckScreen() {
  const styles = useAppStyles();
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = routeParam(idParam);
  const seed = seedsById.get(id) ?? null;
  const [copyId, setCopyId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setCopyId(seed ? deckIdForParent(seed.id) : null);
    }, [seed]),
  );

  const cards = useMemo(() => {
    if (!seed) return [];
    const next: PublicCard[] = [];
    for (let index = 0; index < seed.cards.length; index += 1) {
      const values = seed.cards[index].values;
      next.push({
        id: `${seed.id}-${index}`,
        word: values.word ?? '',
        meaning: values.meaning ?? '',
        level: values.level ?? '',
      });
    }
    return next;
  }, [seed]);

  const addCopy = useCallback(() => {
    if (!seed || busy) return;
    setBusy(true);
    setError(null);
    try {
      const deckId = remixSeed(seed);
      setCopyId(deckId);
      router.push({ pathname: '/deck/[id]', params: { id: deckId } });
    } catch {
      setError('Could not add this deck to the library. Try again.');
    } finally {
      setBusy(false);
    }
  }, [busy, seed]);

  const openCopy = useCallback(() => {
    if (!copyId) return;
    router.push({ pathname: '/deck/[id]', params: { id: copyId } });
  }, [copyId]);

  const renderItem = useCallback(
    ({ item }: { item: PublicCard }) => <CardRow item={item} styles={styles} />,
    [styles],
  );

  const header = useMemo(() => {
    if (!seed) return null;
    return (
      <View style={[styles.block, { gap: 8, marginBottom: 8 }]}>
        <Text style={styles.meta}>Public</Text>
        <Text style={styles.rowTitle}>{seed.title}</Text>
        <Text style={styles.rowMeta}>{seed.cards.length} cards</Text>
        <Text style={styles.body}>{seed.summary}</Text>
        <Text style={styles.meta}>{seed.disclaimer}</Text>
        <Text style={styles.body}>Ask meaning, check word. Adding this deck copies it into your private library.</Text>
        {copyId ? <Button label="Open your copy" kind="primary" onPress={openCopy} styles={styles} /> : null}
        <Button
          label={copyId ? 'Add another copy' : 'Add to library'}
          kind={copyId ? 'secondary' : 'primary'}
          onPress={addCopy}
          styles={styles}
          disabled={busy}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Text style={styles.label}>Cards</Text>
      </View>
    );
  }, [addCopy, busy, copyId, error, openCopy, seed, styles]);

  if (!seed) {
    return (
      <View style={styles.screen}>
        <Stack.Screen options={{ title: 'Public deck' }} />
        <View style={styles.listContent}>
          <Text style={styles.body}>This public deck is not in this build.</Text>
          <Button label="Back to public decks" onPress={() => router.replace('/public' as Href)} styles={styles} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: seed.title }} />
      <View style={styles.pageShell}>
        <FlashList
          data={cards}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          ListHeaderComponent={header}
          contentContainerStyle={styles.listContent}
        />
      </View>
    </View>
  );
}
