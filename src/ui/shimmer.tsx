// One opacity pulse shared by every placeholder on a screen. Reduced motion holds still.

import { useEffect } from 'react';
import { cancelAnimation, Easing, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';

import { useReducedMotion } from './motion';

export function useShimmerOpacity(): SharedValue<number> {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    if (reduced) {
      cancelAnimation(opacity);
      opacity.value = 1;
      return;
    }
    opacity.value = 0.45;
    opacity.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }), -1, true);
    return () => {
      cancelAnimation(opacity);
    };
  }, [opacity, reduced]);

  return opacity;
}
