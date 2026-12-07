import { useCallback, useMemo, useRef, type ComponentRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Gesture, GestureDetector, type GestureType } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import type { AppStyles } from '@/ui/theme';

type Frame = { x: number; y: number; width: number; height: number };

type SessionTileBankProps = {
  tokens: readonly string[];
  hidden: readonly number[];
  placed: readonly (string | null)[];
  bank: readonly string[];
  cardPan: GestureType;
  styles: AppStyles;
  onPlaceAt: (bankIndex: number, tokenIndex: number) => void;
  onReturnWord: (tokenIndex: number) => void;
  onDragActiveChange: (active: boolean) => void;
};

export function SessionTileBank({
  tokens,
  hidden,
  placed,
  bank,
  cardPan,
  styles,
  onPlaceAt,
  onReturnWord,
  onDragActiveChange,
}: SessionTileBankProps) {
  const hiddenSet = useMemo(() => new Set(hidden), [hidden]);
  const blankLayouts = useRef<Map<number, Frame>>(new Map());
  const sentenceRowRef = useRef<ComponentRef<typeof View>>(null);

  const registerBlankLayout = useCallback((tokenIndex: number, layout: Frame) => {
    blankLayouts.current.set(tokenIndex, layout);
  }, []);

  const resolveDrop = useCallback(
    (absoluteX: number, absoluteY: number, bankIndex: number) => {
      const row = sentenceRowRef.current;
      if (!row) {
        return;
      }
      row.measureInWindow((rowX, rowY) => {
        for (const tokenIndex of hidden) {
          if (placed[tokenIndex]) {
            continue;
          }
          const layout = blankLayouts.current.get(tokenIndex);
          if (!layout) {
            continue;
          }
          const x = rowX + layout.x;
          const y = rowY + layout.y;
          if (
            absoluteX >= x &&
            absoluteX <= x + layout.width &&
            absoluteY >= y &&
            absoluteY <= y + layout.height
          ) {
            onPlaceAt(bankIndex, tokenIndex);
            return;
          }
        }
      });
    },
    [hidden, onPlaceAt, placed],
  );

  return (
    <View style={styles.tileStack}>
      <View ref={sentenceRowRef} style={styles.chipWrap} collapsable={false}>
        {tokens.map((token, tokenIndex) => {
          const filled = placed[tokenIndex];
          const isHidden = hiddenSet.has(tokenIndex);
          if (isHidden && !filled) {
            return (
              <BlankSlot
                key={`blank-${tokenIndex}`}
                tokenIndex={tokenIndex}
                styles={styles}
                onLayout={registerBlankLayout}
              />
            );
          }
          if (isHidden && filled) {
            return (
              <Pressable
                key={`filled-${tokenIndex}`}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${filled}`}
                onPress={() => onReturnWord(tokenIndex)}
                style={styles.tileBlankFilled}
              >
                <Text style={styles.chipLabel}>{filled}</Text>
              </Pressable>
            );
          }
          return (
            <View key={`given-${tokenIndex}`} style={styles.tileBlankFilled}>
              <Text style={styles.chipLabel}>{token}</Text>
            </View>
          );
        })}
      </View>
      <View style={styles.chipWrap}>
        {bank.map((word, bankIndex) => (
          <DraggableBankChip
            key={`${word}-${bankIndex}`}
            word={word}
            bankIndex={bankIndex}
            cardPan={cardPan}
            styles={styles}
            onDragActiveChange={onDragActiveChange}
            onDrop={(x, y) => resolveDrop(x, y, bankIndex)}
          />
        ))}
      </View>
    </View>
  );
}

function BlankSlot({
  tokenIndex,
  styles,
  onLayout,
}: {
  tokenIndex: number;
  styles: AppStyles;
  onLayout: (tokenIndex: number, frame: Frame) => void;
}) {
  const report = useCallback(
    (event: { nativeEvent: { layout: Frame } }) => {
      onLayout(tokenIndex, event.nativeEvent.layout);
    },
    [onLayout, tokenIndex],
  );

  return <View style={styles.tileBlank} collapsable={false} onLayout={report} />;
}

function DraggableBankChip({
  word,
  bankIndex,
  cardPan,
  styles,
  onDragActiveChange,
  onDrop,
}: {
  word: string;
  bankIndex: number;
  cardPan: GestureType;
  styles: AppStyles;
  onDragActiveChange: (active: boolean) => void;
  onDrop: (x: number, y: number) => void;
}) {
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const dragging = useSharedValue(0);

  const finishDrop = useCallback(
    (absoluteX: number, absoluteY: number) => {
      onDrop(absoluteX, absoluteY);
      onDragActiveChange(false);
    },
    [onDragActiveChange, onDrop],
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .blocksExternalGesture(cardPan)
        .onStart(() => {
          dragging.value = 1;
          runOnJS(onDragActiveChange)(true);
        })
        .onUpdate((event) => {
          translateX.value = event.translationX;
          translateY.value = event.translationY;
        })
        .onEnd((event) => {
          translateX.value = withSpring(0, { damping: 22, stiffness: 280 });
          translateY.value = withSpring(0, { damping: 22, stiffness: 280 });
          dragging.value = 0;
          runOnJS(finishDrop)(event.absoluteX, event.absoluteY);
        })
        .onFinalize(() => {
          dragging.value = 0;
          runOnJS(onDragActiveChange)(false);
        }),
    [cardPan, dragging, finishDrop, onDragActiveChange, translateX, translateY],
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }, { translateY: translateY.value }],
    zIndex: dragging.value ? 2 : 0,
    opacity: dragging.value ? 0.92 : 1,
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.chip, animatedStyle]}>
        <Text style={styles.chipLabel}>{word}</Text>
      </Animated.View>
    </GestureDetector>
  );
}