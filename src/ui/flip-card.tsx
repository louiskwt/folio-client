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
  /** Pressable header on the front face (badge / prompt). */
  flipHeader?: ReactNode;
  /** Pressable header on the back face (badge). */
  flipBackHeader?: ReactNode;
  /** Shown at the bottom of both faces; tap to flip either way. */
  flipHint?: ReactNode;
};

function FlipPressable({
  label,
  onToggle,
  onPressIn,
  onPressOut,
  style,
  children,
}: {
  label: string;
  onToggle: () => void;
  onPressIn: () => void;
  onPressOut: () => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onToggle}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={style}
    >
      {children}
    </Pressable>
  );
}

export function FlipCard({
  front,
  back,
  onFaceChange,
  cardStyle,
  flipOnCardPress = false,
  flipHeader,
  flipBackHeader,
  flipHint,
}: FlipCardProps) {
  const reduced = useReducedMotion();
  const crossfadeOnly = reduced || Platform.OS === 'web';
  const [showingBack, setShowingBack] = useState(false);
  const spin = useSharedValue(0);
  const pressScale = useSharedValue(1);
  const frontOpacity = useSharedValue(1);
  const backOpacity = useSharedValue(0);

  const animateToFace = useCallback(
    (toBack: boolean) => {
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
    [backOpacity, crossfadeOnly, frontOpacity, spin],
  );

  const toggle = useCallback(() => {
    setShowingBack((current) => {
      const next = !current;
      animateToFace(next);
      onFaceChange?.(next ? 'back' : 'front');
      return next;
    });
  }, [animateToFace, onFaceChange]);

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

  const renderFlipHint = (label: string) =>
    flipHint ? (
      <FlipPressable
        label={label}
        onToggle={toggle}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={styles.flipHintWrap}
      >
        {flipHint}
      </FlipPressable>
    ) : null;

  const body = (
    <Animated.View style={[styles.perspective, cardStyle, perspectiveStyle]}>
      <View style={styles.stage}>
        <Animated.View style={[styles.face, frontFaceStyle]} pointerEvents={showingBack ? 'none' : 'auto'}>
          {flipHeader ? (
            <FlipPressable
              label="Tap to flip"
              onToggle={toggle}
              onPressIn={onPressIn}
              onPressOut={onPressOut}
            >
              {flipHeader}
            </FlipPressable>
          ) : null}
          {front}
          {renderFlipHint('Tap to flip')}
        </Animated.View>
        <Animated.View
          style={[styles.face, styles.faceBack, backFaceStyle]}
          pointerEvents={showingBack ? 'auto' : 'none'}
        >
          {flipBackHeader ? (
            <FlipPressable
              label="Tap to flip back"
              onToggle={toggle}
              onPressIn={onPressIn}
              onPressOut={onPressOut}
            >
              {flipBackHeader}
            </FlipPressable>
          ) : null}
          <View style={styles.backBody}>{back}</View>
          {renderFlipHint('Tap to flip back')}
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
    flexDirection: 'column',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  backBody: {
    flexGrow: 1,
    width: '100%',
  },
  flipHintWrap: {
    marginTop: 'auto',
  },
});