// Three portrait cards stacked as a heap. Swipe moves through the deck. No score, no flip.

import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Text, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { easeOut, springSnap, useReducedMotion } from '@/ui/motion';
import { tileAspect, type AppStyles } from '@/ui/theme';

const SWIPE_DISTANCE = 72;
const FILL = { flex: 1 };
const FACE = { aspectRatio: undefined, flex: 1 } as const;
const BEHIND_NEAR: ViewStyle = { transform: [{ translateY: 10 }, { scale: 0.96 }] };
const BEHIND_FAR: ViewStyle = { transform: [{ translateY: 20 }, { scale: 0.92 }] };

export type HeapCard = {
  id: string;
  prompt: string;
};

type CardHeapProps = {
  cards: readonly HeapCard[];
  styles: AppStyles;
};

/** Portrait card that fits the slot. `reserved` is the peek and the count line. */
export function fitPortrait(width: number, height: number, reserved = 0): { width: number; height: number } {
  const available = height - reserved;
  if (width <= 0 || available <= 0) {
    return { width: 0, height: 0 };
  }
  let cardWidth = width;
  let cardHeight = cardWidth / tileAspect;
  if (cardHeight > available) {
    cardHeight = available;
    cardWidth = cardHeight * tileAspect;
  }
  return { width: Math.round(cardWidth), height: Math.round(cardHeight) };
}

function clampIndex(index: number, count: number): number {
  if (count <= 0) {
    return 0;
  }
  if (index < 0) {
    return 0;
  }
  if (index >= count) {
    return count - 1;
  }
  return index;
}

export const CardHeap = memo(function CardHeap({ cards, styles }: CardHeapProps) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const slideX = useSharedValue(0);
  const indexSv = useSharedValue(0);
  const widthSv = useSharedValue(0);
  const count = cards.length;
  const safeIndex = clampIndex(index, count);

  useEffect(() => {
    setIndex(0);
    indexSv.value = 0;
    slideX.value = 0;
  }, [cards, indexSv, slideX]);

  const commit = useCallback(
    (next: number) => {
      slideX.value = 0;
      indexSv.value = next;
      setIndex(next);
    },
    [indexSv, slideX],
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(count > 1)
        .activeOffsetX([-24, 24])
        .failOffsetY([-18, 18])
        .onUpdate((event) => {
          slideX.value = event.translationX;
        })
        .onEnd((event) => {
          const current = indexSv.value;
          let next = current;
          if (event.translationX <= -SWIPE_DISTANCE) {
            next = current + 1;
          } else if (event.translationX >= SWIPE_DISTANCE) {
            next = current - 1;
          }
          if (next < 0 || next >= count || next === current) {
            slideX.value = reduced ? 0 : withSpring(0, springSnap);
            return;
          }
          if (reduced) {
            slideX.value = 0;
            runOnJS(commit)(next);
            return;
          }
          const direction = next > current ? -1 : 1;
          slideX.value = withTiming(direction * (widthSv.value + 48), { duration: 180, easing: easeOut }, (finished) => {
            if (finished) {
              runOnJS(commit)(next);
            }
          });
        }),
    [commit, count, indexSv, reduced, slideX, widthSv],
  );

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextWidth = event.nativeEvent.layout.width;
      const nextHeight = event.nativeEvent.layout.height;
      widthSv.value = nextWidth;
      setFrame((current) =>
        current.width === nextWidth && current.height === nextHeight ? current : { width: nextWidth, height: nextHeight },
      );
    },
    [widthSv],
  );

  const fitted = fitPortrait(frame.width, frame.height, 64);
  const cardHeight = fitted.height;
  const box = useMemo(
    () => ({
      position: 'absolute' as const,
      left: 0,
      right: 0,
      top: 0,
      height: cardHeight,
    }),
    [cardHeight],
  );
  const front = cards[safeIndex];
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: slideX.value }],
  }));

  const onAccess = useCallback(
    (action: string) => {
      if (action === 'increment') {
        commit(clampIndex(safeIndex + 1, count));
      } else if (action === 'decrement') {
        commit(clampIndex(safeIndex - 1, count));
      }
    },
    [commit, count, safeIndex],
  );

  return (
    <View style={FILL} onLayout={onLayout}>
      {front && cardHeight > 0 ? (
        <View style={{ alignSelf: 'center', height: cardHeight + 24, overflow: 'visible', width: fitted.width }}>
          <BehindCard card={cards[safeIndex + 2]} styles={styles} box={box} behind={BEHIND_FAR} />
          <BehindCard card={cards[safeIndex + 1]} styles={styles} box={box} behind={BEHIND_NEAR} />
          <GestureDetector gesture={pan}>
            <Animated.View
              accessibilityActions={[
                { name: 'increment', label: 'Next card' },
                { name: 'decrement', label: 'Previous card' },
              ]}
              accessibilityHint="Swipe left for the next card. Swipe right for the previous card."
              accessibilityLabel={`Card ${safeIndex + 1} of ${count}. ${front.prompt}`}
              accessibilityRole="adjustable"
              onAccessibilityAction={(event) => onAccess(event.nativeEvent.actionName)}
              style={[styles.tile, box, motion]}
            >
              <View style={[styles.tileTitleOnly, FACE]}>
                <Text style={styles.tileTitle} numberOfLines={6}>
                  {front.prompt}
                </Text>
              </View>
            </Animated.View>
          </GestureDetector>
        </View>
      ) : null}
      {front && cardHeight > 0 ? <Text style={styles.heapCount}>{`${safeIndex + 1} of ${count}`}</Text> : null}
    </View>
  );
});

const BehindCard = memo(function BehindCard({
  card,
  styles,
  box,
  behind,
}: {
  card: HeapCard | undefined;
  styles: AppStyles;
  box: StyleProp<ViewStyle>;
  behind: StyleProp<ViewStyle>;
}) {
  if (!card) {
    return null;
  }
  return <View pointerEvents="none" style={[styles.tile, box, behind]} />;
});
