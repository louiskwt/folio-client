import { Image, type ImageSource } from 'expo-image';
import { memo, useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { coverTitleColor, type CoverTone } from '@/domain';

import { tileAspect, type AppStyles } from './theme';

export type DeckTileModel = {
  id: string;
  title: string;
  cardCount: number;
  coverUri: string | null;
  /** Bundled seed still. Used when coverUri is null. */
  coverSource?: ImageSource | null;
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
  /** Due plates lead: taller and marked in pine ink. */
  lead?: boolean;
};

const TILE_RATIOS = [1.25, 1.35, 1.45, 1.55, 1.65] as const;

/** Stagger portrait heights so columns read as masonry without loading cover dimensions. */
export function tileHeightFor(id: string, columnWidth: number, lead = false): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash + id.charCodeAt(i) * (i + 1)) % TILE_RATIOS.length;
  }
  const ratio = TILE_RATIOS[hash] + (lead ? 0.28 : 0);
  return Math.round(columnWidth * ratio);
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
  lead = false,
}: DeckTileProps) {
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const coverKey = item.coverUri ?? (item.coverSource != null ? `seed:${item.id}` : null);
  const coverSource = coverKey && failedKey !== coverKey
    ? item.coverUri
      ? { uri: item.coverUri }
      : item.coverSource ?? null
    : null;

  const handlePress = useCallback(() => {
    onPress(item.id);
  }, [item.id, onPress]);

  const onCoverError = useCallback(() => {
    if (coverKey) {
      setFailedKey(coverKey);
    }
  }, [coverKey]);

  const count = countLabel(item.cardCount);
  const due = item.dueLabel;
  const a11y = due ? `${item.title}, ${count}, ${due}` : `${item.title}, ${count}`;
  const titleColor = coverTitleColor(item.coverTone);
  const sizeStyle = height != null ? { height, width: '100%' as const } : { aspectRatio: tileAspect, width: '100%' as const };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.tile,
        lead ? styles.tileDue : undefined,
        sizeStyle,
        pressed ? styles.tilePressed : undefined,
      ]}
    >
      {coverSource ? (
        <>
          <Image
            source={coverSource}
            style={styles.tileCover}
            contentFit="cover"
            recyclingKey={item.id}
            onError={onCoverError}
          />
          <View pointerEvents="none" style={styles.tileCoverCopy}>
            <Text style={[styles.tileTitle, { color: titleColor }]} numberOfLines={4}>
              {item.title}
            </Text>
            {showMetaOnCover && due ? (
              <Text style={[styles.tileDueMeta, { color: titleColor }]}>{due}</Text>
            ) : null}
            {showMetaOnCover ? <Text style={[styles.tileMeta, { color: titleColor }]}>{count}</Text> : null}
          </View>
        </>
      ) : (
        <View style={[styles.tileTitleOnly, height != null ? { aspectRatio: undefined, flex: 1 } : null]}>
          <Text style={styles.tileTitle} numberOfLines={4}>
            {item.title}
          </Text>
          {due ? <Text style={styles.tileDueMeta}>{due}</Text> : null}
          <Text style={styles.tileMeta}>{count}</Text>
        </View>
      )}
    </Pressable>
  );
});
