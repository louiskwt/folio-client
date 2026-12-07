import { useCallback, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { easeOut, motion, useReducedMotion } from '@/ui/motion';

type FlipCardProps = {
  front: ReactNode;
  back: ReactNode;
  onFaceChange?: (face: 'front' | 'back') => void;
  cardStyle?: StyleProp<ViewStyle>;
  /** Full-card press flips (Preview). */
  flipOnCardPress?: boolean;
  /** Renders a pressable header row (badge / prompt) that flips without capturing scaffold controls. */
  flipHeader?: ReactNode;
  flipHint?: ReactNode;
};

export function FlipCard({
  front,
  back,
  onFaceChange,
  cardStyle,
  flipOnCardPress = false,
  flipHeader,
  flipHint,
}: FlipCardProps) {
  const reduced = useReducedMotion();
  const crossfadeOnly = reduced || Platform.OS === 'web';
  const [showingBack, setShowingBack] = useState(false);
  const spin = useSharedValue(0);
  const pressScale = useSharedValue(1);
  const frontOpacity = useSharedValue(1);
  const backOpacity = useSharedValue(0);

  const flipTo = useCallback(
    (toBack: boolean) => {
      setShowingBack(toBack);
      onFaceChange?.(toBack ? 'back' : 'front');
      if (crossfadeOnly) {
        frontOpacity.value = withTiming(toBack ? 0 : 1, { duration: motion.crossfadeMs, easing: easeOut });
        backOpacity.value = withTiming(toBack ? 1 : 0, { duration: motion.crossfadeMs, easing: easeOut });
        return;
      }
      spin.value = withTiming(toBack ? 180 : 0, {
        duration: motion.flipMs,
        easing: easeOut,
      });
    },
    [backOpacity, crossfadeOnly, frontOpacity, onFaceChange, spin],
  );

  const toggle = useCallback(() => {
    flipTo(!showingBack);
  }, [flipTo, showingBack]);

  const onPressIn = useCallback(() => {
    pressScale.value = withTiming(motion.pressScale, { duration: 100, easing: Easing.out(Easing.quad) });
  }, [pressScale]);

  const onPressOut = useCallback(() => {
    pressScale.value = withTiming(1, { duration: 140, easing: easeOut });
  }, [pressScale]);

  const perspectiveStyle = useAnimatedStyle(() => ({
    transform: crossfadeOnly ? [{ scale: pressScale.value }] : [{ perspective: 1200 }, { scale: pressScale.value }],
  }));

  const frontFaceStyle = useAnimatedStyle(() => ({
    opacity: crossfadeOnly ? frontOpacity.value : 1,
    transform: crossfadeOnly ? undefined : [{ rotateY: `${spin.value}deg` }],
  }));

  const backFaceStyle = useAnimatedStyle(() => ({
    opacity: crossfadeOnly ? backOpacity.value : 1,
    transform: crossfadeOnly ? undefined : [{ rotateY: `${spin.value + 180}deg` }],
  }));

  const body = (
    <Animated.View style={[styles.perspective, cardStyle, perspectiveStyle]}>
      <View style={styles.stage}>
        <Animated.View style={[styles.face, frontFaceStyle]} pointerEvents={showingBack ? 'none' : 'auto'}>
          {flipHeader ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tap to flip"
              onPress={toggle}
              onPressIn={onPressIn}
              onPressOut={onPressOut}
            >
              {flipHeader}
            </Pressable>
          ) : null}
          {front}
          {flipHint ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tap to flip"
              onPress={toggle}
              onPressIn={onPressIn}
              onPressOut={onPressOut}
              style={styles.flipHintWrap}
            >
              {flipHint}
            </Pressable>
          ) : null}
        </Animated.View>
        <Animated.View
          style={[styles.face, styles.faceBack, backFaceStyle]}
          pointerEvents={showingBack ? 'auto' : 'none'}
        >
          {back}
        </Animated.View>
      </View>
    </Animated.View>
  );

  if (flipOnCardPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tap to flip"
        onPress={toggle}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
      >
        {body}
      </Pressable>
    );
  }

  return body;
}

const styles = StyleSheet.create({
  perspective: {
    width: '100%',
  },
  stage: {
    minHeight: 360,
    width: '100%',
  },
  face: {
    backfaceVisibility: 'hidden',
    width: '100%',
  },
  faceBack: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  flipHintWrap: {
    marginTop: 'auto',
  },
});