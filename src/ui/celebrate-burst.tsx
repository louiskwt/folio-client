import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { easeOut, motion, useReducedMotion } from '@/ui/motion';

const MARK_COUNT = 8;

type CelebrateBurstProps = {
  active: boolean;
  colors: [string, string];
};

export function CelebrateBurst({ active, colors }: CelebrateBurstProps) {
  const reduced = useReducedMotion();
  const seeds = useMemo(
    () =>
      Array.from({ length: MARK_COUNT }, (_, index) => ({
        angle: (index / MARK_COUNT) * Math.PI * 2,
        color: colors[index % 2],
        delay: index * 28,
        distance: 28 + (index % 3) * 10,
      })),
    [colors],
  );

  if (!active || reduced) {
    return null;
  }

  return (
    <View style={styles.host} pointerEvents="none">
      {seeds.map((seed, index) => (
        <BurstMark key={index} {...seed} />
      ))}
    </View>
  );
}

function BurstMark({
  angle,
  color,
  delay,
  distance,
}: {
  angle: number;
  color: string;
  delay: number;
  distance: number;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = 0;
    progress.value = withDelay(
      delay,
      withTiming(1, { duration: motion.burstMs - delay, easing: easeOut }),
    );
  }, [delay, progress]);

  const style = useAnimatedStyle(() => {
    const t = progress.value;
    const dx = Math.cos(angle) * distance * t;
    const dy = Math.sin(angle) * distance * t;
    return {
      opacity: 1 - t,
      transform: [{ translateX: dx }, { translateY: dy }, { scale: 1 - t * 0.4 }],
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
    height: 8,
    position: 'absolute',
    width: 8,
  },
});