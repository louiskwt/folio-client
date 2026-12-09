import { Image } from 'expo-image';
import { memo, useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { tileAspect, type AppStyles } from './theme';

export type DeckTileModel = {
  id: string;
  title: string;
  cardCount: number;
  coverUri: string | null;
};

type DeckTileProps = {
  item: DeckTileModel;
  styles: AppStyles;
  onPress: (id: string) => void;
  /** Optional fixed height for masonry stagger; omit for default portrait aspect. */
  height?: number;
  /** Title and card count drawn on top of a cover. */
  showMetaOnCover?: boolean;
};

const TILE_RATIOS = [1.25, 1.35, 1.45, 1.55, 1.65] as const;
const COVER_FACE = { aspectRatio: undefined, backgroundColor: 'transparent', flex: 1 } as const;

/** Stagger portrait heights so two columns read as masonry without loading cover dimensions. */
export function tileHeightFor(id: string, columnWidth: number): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash + id.charCodeAt(i) * (i + 1)) % TILE_RATIOS.length;
  }
  return Math.round(columnWidth * TILE_RATIOS[hash]);
}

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
  const [failedCover, setFailedCover] = useState<string | null>(null);
  const coverUri = item.coverUri && failedCover !== item.coverUri ? item.coverUri : null;

  const handlePress = useCallback(() => {
    onPress(item.id);
  }, [item.id, onPress]);

  const onCoverError = useCallback(() => {
    if (item.coverUri) {
      setFailedCover(item.coverUri);
    }
  }, [item.coverUri]);

  const meta = countLabel(item.cardCount);
  const sizeStyle = height != null ? { height, width: '100%' as const } : { aspectRatio: tileAspect, width: '100%' as const };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${meta}`}
      onPress={handlePress}
      style={({ pressed }) => [styles.tile, sizeStyle, pressed ? styles.tilePressed : undefined]}
    >
      {coverUri ? (
        <View style={{ flex: 1 }}>
          <Image
            source={{ uri: coverUri }}
            style={styles.tileCover}
            contentFit="cover"
            recyclingKey={item.id}
            onError={onCoverError}
          />
          {showMetaOnCover ? (
            <View style={[styles.tileTitleOnly, COVER_FACE]}>
              <Text style={styles.tileCoverTitle} numberOfLines={3}>
                {item.title}
              </Text>
              <Text style={styles.tileCoverMeta}>{meta}</Text>
            </View>
          ) : null}
        </View>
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
