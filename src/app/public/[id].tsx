// One public theme deck. Browse the same swipe stack as a private copy; add copies it into the library.

import { Image } from 'expo-image';
import { router, Stack, useFocusEffect, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { cardFlip } from '@/domain';
import { deckIdForParent, remixSeed } from '@/db/decks';
import { coverForSeed } from '@/seeds/covers';
import { edbThemeSeeds } from '@/seeds/edb';
import type { SeedList } from '@/seeds/types';
import { Button } from '@/ui/button';
import { CardStack } from '@/ui/card-stack';
import { routeParam } from '@/ui/route-param';
import { useAppStyles } from '@/ui/theme';

const seedsById = new Map<string, SeedList>();
for (const seed of edbThemeSeeds) {
  seedsById.set(seed.id, seed);
}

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
    const next: { id: string; preview: string; back: string }[] = [];
    for (let index = 0; index < seed.cards.length; index += 1) {
      const flip = cardFlip(seed.cards[index].values, seed.fields, seed.recipe);
      next.push({ id: `${seed.id}-${index}`, preview: flip.face, back: flip.back });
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

  const seedCover = coverForSeed(seed.id);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: seed.title }} />
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.listContent, styles.pageShell, { alignSelf: 'center' }]}
      >
        <View style={[styles.block, { gap: 14 }]}>
          <Text style={styles.meta}>Public</Text>
          {seedCover ? (
            <View style={[styles.coverThumb, { alignSelf: 'flex-start', height: 72, width: 72 }]}>
              <Image source={seedCover.source} style={{ width: '100%', height: '100%' }} contentFit="cover" />
            </View>
          ) : null}
          <Text style={styles.rowTitle}>{seed.title}</Text>
          <Text style={styles.rowMeta}>{seed.cards.length} cards</Text>
          <Text style={styles.body}>{seed.summary}</Text>
          <Text style={styles.body}>
            Ask {seed.recipe.promptField}, check {seed.recipe.answerField}. Adding copies this deck into your private
            library.
          </Text>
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
          <View style={styles.stackColumn}>
            <CardStack deckId={seed.id} cards={cards} />
          </View>
          <Text style={styles.meta}>{seed.disclaimer}</Text>
        </View>
      </ScrollView>
    </View>
  );
}
