import { Image } from 'expo-image';
import { memo, useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';

import { coverTitleColor, type CoverTone } from '@/domain';

import { tileAspect, type AppStyles } from './theme';

export type DeckTileModel = {
  id: string;
  title: string;
  cardCount: number;
  coverUri: string | null;
  coverTone?: CoverTone | null;
};

type DeckTileProps = {
  item: DeckTileModel;
  styles: AppStyles;
  onPress: (id: string) => void;
  /** Optional fixed height for masonry stagger; omit for default portrait aspect. */
  height?: number;
  /** Setup preview shows count; Home cover tiles are image-only. */
  showMetaOnCover?: boolean;
};

function countLabel(count: number) {
  return `${count} ${count === 1 ? 'card' : 'cards'}`;
}

export const DeckTile = memo(function DeckTile({
  item,
  styles,
  onPress,
  height,
  showMetaOnCover = false,
}: DeckTileProps) {
  const handlePress = useCallback(() => {
    onPress(item.id);
  }, [item.id, onPress]);

  const meta = countLabel(item.cardCount);
  const titleColor = coverTitleColor(item.coverTone);
  const sizeStyle = height != null ? { height, width: '100%' as const } : { aspectRatio: tileAspect, width: '100%' as const };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${meta}`}
      onPress={handlePress}
      style={({ pressed }) => [styles.tile, sizeStyle, pressed ? styles.tilePressed : undefined]}
    >
      {item.coverUri ? (
        <>
          <Image source={{ uri: item.coverUri }} style={styles.tileCover} contentFit="cover" recyclingKey={item.id} />
          <View pointerEvents="none" style={styles.tileCoverCopy}>
            <Text style={[styles.tileTitle, { color: titleColor }]} numberOfLines={4}>
              {item.title}
            </Text>
            {showMetaOnCover ? <Text style={[styles.tileMeta, { color: titleColor }]}>{meta}</Text> : null}
          </View>
        </>
      ) : (
        <View style={[styles.tileTitleOnly, height != null ? { aspectRatio: undefined, flex: 1 } : null]}>
          <Text style={styles.tileTitle} numberOfLines={4}>
            {item.title}
          </Text>
          <Text style={styles.tileMeta}>{meta}</Text>
        </View>
      )}
    </Pressable>
  );
});
