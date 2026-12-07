import { useCallback, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { easeFlip, easeOut, motion, useReducedMotion } from '@/ui/motion';
import { usePalette } from '@/ui/theme';

type FlipCardProps = {
  front: ReactNode;
  back: ReactNode;
  onFaceChange?: (face: 'front' | 'back') => void;
  cardStyle?: StyleProp<ViewStyle>;
  /** Chrome applied to both faces so the border turns with the sheet. */
  faceStyle?: StyleProp<ViewStyle>;
  /** Tinted wash drawn inside each face (verdict color). */
  washColor?: string | null;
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
  disabled,
  onToggle,
  onPressIn,
  onPressOut,
  style,
  children,
}: {
  label: string;
  disabled?: boolean;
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
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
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
  faceStyle,
  washColor,
  flipOnCardPress = false,
  flipHeader,
  flipBackHeader,
  flipHint,
}: FlipCardProps) {
  const palette = usePalette();
  const reduced = useReducedMotion();
  const crossfadeOnly = reduced || Platform.OS === 'web';
  const [showingBack, setShowingBack] = useState(false);
  const [flipping, setFlipping] = useState(false);
  const spin = useSharedValue(0);
  const pressScale = useSharedValue(1);
  const frontOpacity = useSharedValue(1);
  const backOpacity = useSharedValue(0);
  const crossfade = useSharedValue(0);

  const finishFlip = useCallback(() => {
    setFlipping(false);
  }, []);

  const animateToFace = useCallback(
    (toBack: boolean) => {
      setFlipping(true);
      if (crossfadeOnly) {
        crossfade.value = withTiming(toBack ? 1 : 0, { duration: motion.crossfadeMs, easing: easeFlip }, (done) => {
          if (done) {
            runOnJS(finishFlip)();
          }
        });
        frontOpacity.value = withTiming(toBack ? 0 : 1, { duration: motion.crossfadeMs, easing: easeFlip });
        backOpacity.value = withTiming(toBack ? 1 : 0, { duration: motion.crossfadeMs, easing: easeFlip });
        return;
      }
      spin.value = withTiming(
        toBack ? 180 : 0,
        {
          duration: motion.flipMs,
          easing: easeFlip,
        },
        (done) => {
          if (done) {
            runOnJS(finishFlip)();
          }
        },
      );
    },
    [backOpacity, crossfade, crossfadeOnly, finishFlip, frontOpacity, spin],
  );

  const toggle = useCallback(() => {
    if (flipping) {
      return;
    }
    setShowingBack((current) => {
      const next = !current;
      animateToFace(next);
      onFaceChange?.(next ? 'back' : 'front');
      return next;
    });
  }, [animateToFace, flipping, onFaceChange]);

  const onPressIn = useCallback(() => {
    if (flipping) {
      return;
    }
    pressScale.value = withTiming(motion.pressScale, { duration: 120, easing: Easing.out(Easing.quad) });
  }, [flipping, pressScale]);

  const onPressOut = useCallback(() => {
    pressScale.value = withTiming(1, { duration: 180, easing: easeOut });
  }, [pressScale]);

  const shellStyle = useAnimatedStyle(() => {
    if (crossfadeOnly) {
      const lift = interpolate(crossfade.value, [0, 0.5, 1], [1, motion.flipLiftPeak, 1]);
      const drift = interpolate(crossfade.value, [0, 1], [0, -4]);
      return {
        opacity: 1,
        transform: [{ translateY: drift }, { scale: pressScale.value * lift }],
      };
    }
    const lift = interpolate(spin.value, [0, 90, 180], [1, motion.flipLiftPeak, 1]);
    const tiltX = interpolate(spin.value, [0, 90, 180], [0, motion.flipTiltDeg, 0]);
    return {
      transform: [
        { perspective: motion.flipPerspective },
        { rotateX: `${tiltX}deg` },
        { scale: pressScale.value * lift },
      ],
    };
  });

  const frontFaceStyle = useAnimatedStyle(() => {
    if (crossfadeOnly) {
      const drift = interpolate(crossfade.value, [0, 1], [0, -6]);
      return {
        opacity: frontOpacity.value,
        transform: [{ translateY: drift }],
      };
    }
    return {
      opacity: 1,
      transform: [{ rotateY: `${spin.value}deg` }],
    };
  });

  const edgeStyle = useAnimatedStyle(() => {
    if (crossfadeOnly) {
      return { opacity: 0 };
    }
    return {
      opacity: interpolate(spin.value, [0, 90, 180], [0, 0.9, 0]),
    };
  });

  const backFaceStyle = useAnimatedStyle(() => {
    if (crossfadeOnly) {
      const drift = interpolate(crossfade.value, [0, 1], [6, 0]);
      return {
        opacity: backOpacity.value,
        transform: [{ translateY: drift }],
      };
    }
    return {
      opacity: 1,
      transform: [{ rotateY: `${spin.value + 180}deg` }],
    };
  });

  const renderFlipHint = (label: string) =>
    flipHint ? (
      <FlipPressable
        label={label}
        disabled={flipping}
        onToggle={toggle}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        style={styles.flipHintWrap}
      >
        {flipHint}
      </FlipPressable>
    ) : null;

  const body = (
    <Animated.View style={[styles.perspective, cardStyle, shellStyle]}>
      <View style={styles.stage}>
        <Animated.View
          style={[styles.face, styles.faceColumn, faceStyle, styles.face3d, frontFaceStyle]}
          pointerEvents={showingBack || flipping ? 'none' : 'auto'}
        >
          {washColor ? (
            <View pointerEvents="none" style={[styles.wash, { backgroundColor: washColor }]} />
          ) : null}
          {flipHeader ? (
            <FlipPressable
              label="Tap to flip"
              disabled={flipping}
              onToggle={toggle}
              onPressIn={onPressIn}
              onPressOut={onPressOut}
            >
              {flipHeader}
            </FlipPressable>
          ) : null}
          <View style={styles.faceBody}>{front}</View>
          {renderFlipHint('Tap to flip')}
        </Animated.View>
        <Animated.View
          style={[styles.face, styles.faceColumn, styles.faceBack, faceStyle, styles.face3d, backFaceStyle]}
          pointerEvents={showingBack && !flipping ? 'auto' : 'none'}
        >
          {washColor ? (
            <View pointerEvents="none" style={[styles.wash, { backgroundColor: washColor }]} />
          ) : null}
          {flipBackHeader ? (
            <FlipPressable
              label="Tap to flip back"
              disabled={flipping}
              onToggle={toggle}
              onPressIn={onPressIn}
              onPressOut={onPressOut}
            >
              {flipBackHeader}
            </FlipPressable>
          ) : null}
          <View style={styles.faceBody}>{back}</View>
          {renderFlipHint('Tap to flip back')}
        </Animated.View>
        <Animated.View
          pointerEvents="none"
          style={[styles.paperEdge, { backgroundColor: palette.text }, edgeStyle]}
        />
      </View>
    </Animated.View>
  );

  if (flipOnCardPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tap to flip"
        disabled={flipping}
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

/** Matches session flip stage; both faces share this height so the hint pins to the bottom. */
const STAGE_MIN_HEIGHT = 360;

const styles = StyleSheet.create({
  perspective: {
    width: '100%',
  },
  stage: {
    minHeight: STAGE_MIN_HEIGHT,
    width: '100%',
  },
  face: {
    backfaceVisibility: 'hidden',
    width: '100%',
  },
  faceColumn: {
    flexDirection: 'column',
    minHeight: STAGE_MIN_HEIGHT,
  },
  face3d: {
    overflow: 'visible',
  },
  faceBack: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  faceBody: {
    flexGrow: 1,
    width: '100%',
  },
  flipHintWrap: {
    marginTop: 'auto',
    paddingTop: 12,
    width: '100%',
  },
  wash: {
    ...StyleSheet.absoluteFill,
    opacity: 0.55,
  },
  paperEdge: {
    alignSelf: 'center',
    borderRadius: 2,
    bottom: 12,
    position: 'absolute',
    top: 12,
    width: 3,
    zIndex: 2,
  },
});