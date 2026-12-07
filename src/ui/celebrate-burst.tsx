import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { easeOut, motion, useReducedMotion } from '@/ui/motion';

const MARK_COUNT = 12;

type CelebrateBurstProps = {
  active: boolean;
  colors: [string, string];
};

export function CelebrateBurst({ active, colors }: CelebrateBurstProps) {
  const reduced = useReducedMotion();

  if (!active || reduced) {
    return null;
  }

  return (
    <View style={styles.host} pointerEvents="none">
      {Array.from({ length: MARK_COUNT }, (_, index) => (
        <BurstMark
          key={index}
          angle={(index / MARK_COUNT) * Math.PI * 2}
          color={colors[index % 2]}
          delay={index * 22}
          distance={36 + (index % 4) * 14}
          size={index % 3 === 0 ? 12 : 9}
        />
      ))}
    </View>
  );
}

function BurstMark({
  angle,
  color,
  delay,
  distance,
  size,
}: {
  angle: number;
  color: string;
  delay: number;
  distance: number;
  size: number;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      progress.value = withDelay(
        delay,
        withTiming(1, { duration: Math.max(1, motion.burstMs - delay), easing: easeOut }),
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [delay, progress]);

  const style = useAnimatedStyle(() => {
    const t = progress.value;
    const dx = Math.cos(angle) * distance * t;
    const dy = Math.sin(angle) * distance * t;
    return {
      height: size,
      opacity: 1 - t * 0.85,
      transform: [{ translateX: dx }, { translateY: dy }, { scale: 1 - t * 0.35 }],
      width: size,
    };
  });

  return <Animated.View style={[styles.mark, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  host: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: {
    borderRadius: 999,
    position: 'absolute',
  },
});