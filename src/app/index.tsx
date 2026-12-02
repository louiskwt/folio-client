import { FlashList } from '@shopify/flash-list';
import { router, useFocusEffect } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { createPiece, listPieces, type PieceSummary } from '@/db/pieces';
import { Button } from '@/ui/button';
import { useAppStyles, type AppStyles } from '@/ui/theme';

function keyExtractor(item: PieceSummary) {
  return item.id;
}

const LibraryRow = memo(function LibraryRow({
  item,
  styles,
  onPress,
}: {
  item: PieceSummary;
  styles: AppStyles;
  onPress: (id: string) => void;
}) {
  const handlePress = useCallback(() => {
    onPress(item.id);
  }, [item.id, onPress]);
  const count = `${item.rowCount} ${item.rowCount === 1 ? 'row' : 'rows'}`;
  const meta = item.parentTitle ? `${count} · Remix of ${item.parentTitle}` : count;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={handlePress}
      style={({ pressed }) => (pressed ? styles.rowPressed : styles.row)}
    >
      <Text style={styles.rowTitle}>{item.title}</Text>
      <Text style={styles.rowMeta}>{meta}</Text>
    </Pressable>
  );
});

const LibraryHeader = memo(function LibraryHeader({
  styles,
  onCreate,
  onSeeds,
}: {
  styles: AppStyles;
  onCreate: () => void;
  onSeeds: () => void;
}) {
  return (
    <View style={styles.block}>
      <Text style={styles.body}>Private pieces on this phone. Studying and export do not use the network.</Text>
      <View style={styles.buttonRow}>
        <Button label="New piece" kind="primary" onPress={onCreate} styles={styles} />
        <Button label="Remix a seed" onPress={onSeeds} styles={styles} />
      </View>
    </View>
  );
});

export default function LibraryScreen() {
  const styles = useAppStyles();
  const [pieces, setPieces] = useState<PieceSummary[]>([]);

  const refresh = useCallback(() => {
    setPieces(listPieces());
  }, []);

  useFocusEffect(refresh);

  const openPiece = useCallback((pieceId: string) => {
    router.push({ pathname: '/piece/[id]', params: { id: pieceId } });
  }, []);

  const create = useCallback(() => {
    const id = createPiece();
    router.push({ pathname: '/piece/[id]', params: { id } });
  }, []);

  const openSeeds = useCallback(() => {
    router.push('/seeds');
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: PieceSummary }) => <LibraryRow item={item} styles={styles} onPress={openPiece} />,
    [openPiece, styles],
  );

  const header = useMemo(
    () => <LibraryHeader styles={styles} onCreate={create} onSeeds={openSeeds} />,
    [create, openSeeds, styles],
  );

  const empty = useMemo(
    () => <Text style={styles.empty}>No pieces yet. Write one, or remix the writing list.</Text>,
    [styles],
  );

  return (
    <View style={styles.screen}>
      <FlashList
        style={styles.screen}
        data={pieces}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
      />
    </View>
  );
}
