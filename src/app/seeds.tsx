// Copies hkdseWritingSeed into a new private deck. Leaving without remixing writes nothing.

import { router } from 'expo-router';
import { useCallback } from 'react';
import { Text, View } from 'react-native';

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

  return (
    <View style={styles.screen}>
      <View style={styles.listContent}>
        <View style={styles.row}>
          <Text style={styles.rowTitle}>{hkdseWritingSeed.title}</Text>
          <Text style={styles.rowMeta}>{hkdseWritingSeed.cards.length} cards</Text>
          <Text style={styles.body}>{hkdseWritingSeed.summary}</Text>
          <Text style={styles.meta}>{hkdseWritingSeed.disclaimer}</Text>
        </View>
        <Button label="Remix onto this phone" kind="primary" onPress={remix} styles={styles} />
        <Text style={styles.meta}>Declining leaves nothing in the library. The remix is a private copy.</Text>
      </View>
    </View>
  );
}
