import { useCallback, useRef, type ComponentRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Gesture, GestureDetector, type GestureType } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import type { AppStyles } from '@/ui/theme';

type Frame = { x: number; y: number; width: number; height: number };

type SessionClozeTileBankProps = {
  before: string;
  after: string;
  fill: string | null;
  bank: readonly string[];
  cardPan: GestureType;
  styles: AppStyles;
  onPlaceWord: (bankIndex: number) => void;
  onReturnWord: () => void;
  onDragActiveChange: (active: boolean) => void;
};

export function SessionClozeTileBank({
  before,
  after,
  fill,
  bank,
  cardPan,
  styles,
  onPlaceWord,
  onReturnWord,
  onDragActiveChange,
}: SessionClozeTileBankProps) {
  const blankLayout = useRef<Frame | null>(null);
  const sentenceRowRef = useRef<ComponentRef<typeof View>>(null);

  const registerBlank = useCallback((layout: Frame) => {
    blankLayout.current = layout;
  }, []);

  const resolveDrop = useCallback(
    (absoluteX: number, absoluteY: number, bankIndex: number) => {
      if (fill) {
        return;
      }
      const row = sentenceRowRef.current;
      const layout = blankLayout.current;
      if (!row || !layout) {
        return;
      }
      row.measureInWindow((rowX, rowY) => {
        const x = rowX + layout.x;
        const y = rowY + layout.y;
        if (
          absoluteX >= x &&
          absoluteX <= x + layout.width &&
          absoluteY >= y &&
          absoluteY <= y + layout.height
        ) {
          onPlaceWord(bankIndex);
        }
      });
    },
    [fill, onPlaceWord],
  );

  return (
    <View style={styles.tileStack}>
      <View ref={sentenceRowRef} style={styles.clozeSentence} collapsable={false}>
        {before ? <Text style={styles.clozeText}>{before}</Text> : null}
        {fill ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${fill}`}
            onPress={onReturnWord}
            style={styles.tileBlankFilled}
          >
            <Text style={styles.chipLabel}>{fill}</Text>
          </Pressable>
        ) : (
          <ClozeBlank styles={styles} onLayout={registerBlank} />
        )}
        {after ? <Text style={styles.clozeText}>{after}</Text> : null}
      </View>
      <View style={styles.chipWrap}>
        {bank.map((word, bankIndex) => (
          <DraggableChip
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

function ClozeBlank({
  styles,
  onLayout,
}: {
  styles: AppStyles;
  onLayout: (layout: Frame) => void;
}) {
  const report = useCallback(
    (event: { nativeEvent: { layout: Frame } }) => {
      onLayout(event.nativeEvent.layout);
    },
    [onLayout],
  );

  return <View style={styles.tileBlankWide} collapsable={false} onLayout={report} />;
}

function DraggableChip({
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

  const pan = Gesture.Pan()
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
    });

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