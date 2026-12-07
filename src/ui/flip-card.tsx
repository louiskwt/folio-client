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
  const rotation = useSharedValue(0);
  const pressScale = useSharedValue(1);
  const frontOpacity = useSharedValue(1);
  const backOpacity = useSharedValue(0);

  const flipTo = useCallback(
    (back: boolean) => {
      setShowingBack(back);
      onFaceChange?.(back ? 'back' : 'front');
      if (crossfadeOnly) {
        frontOpacity.value = withTiming(back ? 0 : 1, { duration: motion.crossfadeMs, easing: easeOut });
        backOpacity.value = withTiming(back ? 1 : 0, { duration: motion.crossfadeMs, easing: easeOut });
        return;
      }
      rotation.value = withTiming(back ? 180 : 0, {
        duration: motion.flipMs,
        easing: easeOut,
      });
    },
    [backOpacity, crossfadeOnly, frontOpacity, onFaceChange, rotation],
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

  const shellStyle = useAnimatedStyle(() => ({
    transform: crossfadeOnly
      ? [{ scale: pressScale.value }]
      : [{ scale: pressScale.value }, { perspective: 1200 }, { rotateY: `${rotation.value}deg` }],
  }));

  const frontFaceStyle = useAnimatedStyle(() => ({
    opacity: crossfadeOnly ? frontOpacity.value : rotation.value < 90 ? 1 : 0,
    transform: crossfadeOnly ? undefined : [{ rotateY: '0deg' }],
  }));

  const backFaceStyle = useAnimatedStyle(() => ({
    opacity: crossfadeOnly ? backOpacity.value : rotation.value >= 90 ? 1 : 0,
    transform: crossfadeOnly ? undefined : [{ rotateY: '180deg' }],
  }));

  const body = (
    <Animated.View style={[styles.shell, cardStyle, shellStyle]}>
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
        style={[styles.face, crossfadeOnly ? styles.faceBackCrossfade : styles.faceBack, backFaceStyle]}
        pointerEvents={showingBack ? 'auto' : 'none'}
      >
        {back}
      </Animated.View>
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
  shell: {
    width: '100%',
  },
  face: {
    backfaceVisibility: 'hidden',
    width: '100%',
  },
  faceBack: {
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  faceBackCrossfade: {
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  flipHintWrap: {
    marginTop: 'auto',
  },
});