// HKDSE writing stays a remixable seed. Theme vocabulary lives on the public shelf.

import { router, type Href } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { remixSeed } from '@/db/decks';
import { hkdseWritingSeed } from '@/seeds/hkdse-writing';
import { Button } from '@/ui/button';
import { useAppStyles } from '@/ui/theme';

export default function SeedsScreen() {
  const styles = useAppStyles();
  const remix = useCallback(() => {
    const id = remixSeed(hkdseWritingSeed);
    router.replace({ pathname: '/deck/[id]', params: { id } });
  }, []);
  const openPublic = useCallback(() => {
    router.push('/public' as Href);
  }, []);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.listContent}>
      <View style={styles.block}>
        <Text style={styles.rowTitle}>Public theme decks</Text>
        <Text style={styles.body}>
          Science, politics, school, and the other theme decks are public. Anyone who opens Folio can read them and add a
          private copy.
        </Text>
        <Button label="Open public decks" kind="primary" onPress={openPublic} styles={styles} />
      </View>
      <View style={styles.row}>
        <Text style={styles.rowTitle}>{hkdseWritingSeed.title}</Text>
        <Text style={styles.rowMeta}>{hkdseWritingSeed.cards.length} cards</Text>
        <Text style={styles.body}>{hkdseWritingSeed.summary}</Text>
        <Text style={styles.meta}>{hkdseWritingSeed.disclaimer}</Text>
        <Button label="Remix onto this phone" kind="primary" onPress={remix} styles={styles} />
      </View>
      <Text style={styles.meta}>Declining leaves nothing in the library. The remix is a private copy.</Text>
    </ScrollView>
  );
}
