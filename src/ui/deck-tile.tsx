import { Image } from 'expo-image';
import { memo, useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { coverTitleColor, type CoverTone } from '@/domain';

import { tileAspect, type AppStyles } from './theme';

export type DeckTileModel = {
  id: string;
  title: string;
  cardCount: number;
  coverUri: string | null;
  coverTone?: CoverTone | null;
  dueLabel?: string | null;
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

  const meta = item.dueLabel ? `${countLabel(item.cardCount)} · ${item.dueLabel}` : countLabel(item.cardCount);
  const titleColor = coverTitleColor(item.coverTone);
  const sizeStyle = height != null ? { height, width: '100%' as const } : { aspectRatio: tileAspect, width: '100%' as const };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${meta}`}
      onPress={handlePress}
      style={({ pressed }) => [styles.tile, sizeStyle, pressed ? styles.tilePressed : undefined]}
    >
      {coverUri ? (
        <>
          <Image
            source={{ uri: coverUri }}
            style={styles.tileCover}
            contentFit="cover"
            recyclingKey={item.id}
            onError={onCoverError}
          />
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
