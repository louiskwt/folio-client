import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { easeFlip, easeOut, motion, springSnap, useReducedMotion } from '@/ui/motion';
import { fonts, radii, space, useAppStyles, usePalette } from '@/ui/theme';

type StackCard = { id: string; preview: string; back: string };

const CARD_HEIGHT = 176;
const PEEK = 14;
const SWIPE = 72;

export function CardStack({
  deckId,
  cards,
  onOpen,
}: {
  deckId: string;
  cards: readonly StackCard[];
  onOpen?: (id: string) => void;
}) {
  const styles = useAppStyles();
  const palette = usePalette();
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const moving = useRef(false);
  const drag = useSharedValue(0);
  const spin = useSharedValue(0);
  const fade = useSharedValue(reduced ? 1 : 0);
  const width = useSharedValue(280);
  const showingBack = useRef(false);

  useEffect(() => {
    setIndex(0);
    drag.value = 0;
    spin.value = 0;
    showingBack.current = false;
  }, [deckId, drag, spin]);

  useEffect(() => {
    setIndex((current) => (cards.length === 0 ? 0 : Math.min(current, cards.length - 1)));
  }, [cards.length]);

  const settle = useCallback((next: number) => {
    moving.current = false;
    setIndex(next);
  }, []);

  const release = useCallback(() => {
    moving.current = false;
    drag.value = withSpring(0, springSnap);
  }, [drag]);

  useEffect(() => {
    fade.value = reduced ? 1 : 0;
  }, [fade, reduced]);

  useLayoutEffect(() => {
    drag.value = 0;
    spin.value = 0;
    showingBack.current = false;
  }, [drag, index, spin]);

  const go = useCallback(
    (direction: 1 | -1) => {
      if (moving.current) {
        return;
      }
      const next = index + direction;
      if (next < 0 || next >= cards.length) {
        drag.value = withSpring(0, springSnap);
        return;
      }
      if (reduced) {
        settle(next);
        return;
      }
      moving.current = true;
      const travel = Math.max(width.value, 240);
      drag.value = withTiming(direction * -travel, { duration: motion.exitMs, easing: easeOut }, (finished) => {
        if (finished) {
          runOnJS(settle)(next);
          return;
        }
        runOnJS(release)();
      });
    },
    [cards.length, drag, index, reduced, release, settle, width],
  );

  const open = useCallback(() => {
    const card = cards[index];
    if (card && onOpen) {
      onOpen(card.id);
    }
  }, [cards, index, onOpen]);

  const toggleFlip = useCallback(() => {
    showingBack.current = !showingBack.current;
    spin.value = withTiming(showingBack.current ? 180 : 0, {
      duration: reduced ? motion.crossfadeMs : motion.flipMs,
      easing: easeFlip,
    });
  }, [reduced, spin]);

  const canOpen = onOpen != null;
  const gesture = useMemo(
    () =>
      Gesture.Exclusive(
        Gesture.Pan()
          .enabled(cards.length > 1)
          .activeOffsetX([-20, 20])
          .failOffsetY([-16, 16])
          .onUpdate((event) => {
            drag.value = event.translationX;
          })
          .onEnd((event) => {
            if (event.translationX <= -SWIPE || event.velocityX < -700) {
              runOnJS(go)(1);
              return;
            }
            if (event.translationX >= SWIPE || event.velocityX > 700) {
              runOnJS(go)(-1);
              return;
            }
            drag.value = withSpring(0, springSnap);
          }),
        Gesture.Tap()
          .maxDistance(18)
          .onEnd((event) => {
            if (canOpen && event.x >= width.value - 56 && event.y <= 56) {
              runOnJS(open)();
              return;
            }
            runOnJS(toggleFlip)();
          }),
      ),
    [canOpen, cards.length, drag, go, open, toggleFlip, width],
  );

  const frontStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: drag.value }, { rotateZ: `${drag.value / 28}deg` }],
  }));

  const shownStyle = useAnimatedStyle(() => ({
    opacity: fade.value ? interpolate(spin.value, [0, 180], [1, 0]) : 1,
    transform: [{ perspective: motion.flipPerspective }, { rotateY: fade.value ? '0deg' : `${spin.value}deg` }],
  }));

  const hiddenStyle = useAnimatedStyle(() => ({
    opacity: fade.value ? interpolate(spin.value, [0, 180], [0, 1]) : 1,
    transform: [
      { perspective: motion.flipPerspective },
      { rotateY: fade.value ? '0deg' : `${spin.value + 180}deg` },
    ],
  }));

  if (cards.length === 0) {
    return <Text style={styles.empty}>No cards yet.</Text>;
  }

  const current = cards[index] ?? cards[0];
  const behind = [index + 2, index + 1].filter((slot) => slot < cards.length);

  return (
    <View style={{ gap: space.sm }}>
      <View
        style={{ height: CARD_HEIGHT + PEEK * 2 }}
        onLayout={(event) => {
          width.value = event.nativeEvent.layout.width;
        }}
      >
        {behind.map((slot) => {
          const depth = slot - index;
          return (
            <View
              key={cards[slot].id}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: depth * 12,
                right: depth * 12,
                top: depth * PEEK,
                height: CARD_HEIGHT,
                borderRadius: radii.lg,
                borderWidth: 1,
                borderColor: palette.border,
                backgroundColor: palette.surface,
                opacity: depth === 2 ? 0.45 : 0.75,
              }}
            />
          );
        })}
        <GestureDetector gesture={gesture}>
          <Animated.View
            accessible
            accessibilityRole={Platform.OS === 'web' ? 'none' : 'button'}
            accessibilityLabel={`${current.preview}, ${index + 1} of ${cards.length}`}
            accessibilityHint={
              onOpen
                ? 'Swipe sideways to browse. Double tap to flip. Use Edit card to open.'
                : 'Swipe sideways to browse. Double tap to flip.'
            }
            accessibilityActions={[
              { name: 'increment', label: 'Next card' },
              { name: 'decrement', label: 'Previous card' },
              ...(onOpen ? [{ name: 'edit' as const, label: 'Edit card' }] : []),
            ]}
            onAccessibilityAction={(event) => {
              if (event.nativeEvent.actionName === 'increment') {
                go(1);
              }
              if (event.nativeEvent.actionName === 'decrement') {
                go(-1);
              }
              if (event.nativeEvent.actionName === 'edit') {
                open();
              }
            }}
            style={[
              {
                position: 'absolute',
                left: 0,
                right: 0,
                top: 0,
                height: CARD_HEIGHT,
                zIndex: 3,
                borderRadius: radii.lg,
                borderWidth: 1,
                borderColor: palette.border,
                backgroundColor: palette.surface,
                alignItems: 'center',
                justifyContent: 'center',
                shadowColor: palette.text,
                shadowOffset: { width: 0, height: 10 },
                shadowOpacity: 0.16,
                shadowRadius: 16,
                elevation: 4,
              },
              frontStyle,
            ]}
          >
            <Animated.View style={[sheet.face, shownStyle]} pointerEvents="none">
              <Text style={[sheet.word, { color: palette.text }]} numberOfLines={4}>
                {current.preview}
              </Text>
            </Animated.View>
            <Animated.View style={[sheet.face, hiddenStyle]} pointerEvents="none">
              <Text style={[sheet.word, { color: palette.text }]} numberOfLines={4}>
                {current.back}
              </Text>
            </Animated.View>
            {onOpen ? (
              <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={sheet.pencil}>
                <SymbolView
                  name={'pencil' as 'plus'}
                  size={15}
                  tintColor={palette.secondary}
                  fallback={<Text style={{ color: palette.secondary, fontSize: 14 }}>Edit</Text>}
                />
              </View>
            ) : null}
          </Animated.View>
        </GestureDetector>
      </View>
      <Text style={[styles.meta, { textAlign: 'center' }]}>
        {index + 1} / {cards.length}
      </Text>
    </View>
  );
}

const sheet = StyleSheet.create({
  face: {
    alignItems: 'center',
    backfaceVisibility: 'hidden',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    paddingHorizontal: space.xl,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  pencil: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    position: 'absolute',
    right: 4,
    top: 4,
    width: 44,
    zIndex: 4,
  },
  word: {
    fontFamily: fonts.bold,
    fontSize: 22,
    letterSpacing: -0.4,
    textAlign: 'center',
  },
});
