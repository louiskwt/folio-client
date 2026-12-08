import { Image } from 'expo-image';
import { memo, useCallback } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { CoverTone } from '@/domain';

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
  const lightCover = item.coverTone === 'light';
  const titleColor = lightCover ? '#1a1c1a' : '#ffffff';
  const scrim = lightCover ? 'rgba(255,255,255,0.42)' : 'rgba(0,0,0,0.28)';
  const sizeStyle = height != null ? { height, width: '100%' as const } : { aspectRatio: tileAspect, width: '100%' as const };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.title}, ${meta}`}
      onPress={handlePress}
      style={({ pressed }) => [styles.tile, sizeStyle, pressed ? styles.tilePressed : undefined]}
    >
      {item.coverUri ? (
        <View style={{ flex: 1 }}>
          <Image source={{ uri: item.coverUri }} style={styles.tileCover} contentFit="cover" recyclingKey={item.id} />
          <View
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              paddingHorizontal: 12,
              paddingVertical: 14,
              backgroundColor: scrim,
            }}
          >
            <Text style={[styles.tileCoverTitle, { color: titleColor, textShadowColor: lightCover ? 'transparent' : 'rgba(0,0,0,0.45)' }]} numberOfLines={3}>
              {item.title}
            </Text>
            {showMetaOnCover ? (
              <Text style={[styles.tileCoverMeta, { color: titleColor }]}>{meta}</Text>
            ) : null}
          </View>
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
