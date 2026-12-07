import {
  cancelAnimation,
  runOnJS,
  type SharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { easeOut, motion } from './tokens';

export function cancelMotion(...values: SharedValue<number>[]) {
  for (const value of values) {
    cancelAnimation(value);
    value.value = value.value;
  }
}

export function resetMotionValues(effectX: SharedValue<number>, effectScale: SharedValue<number>) {
  cancelAnimation(effectX);
  cancelAnimation(effectScale);
  effectX.value = 0;
  effectScale.value = 1;
}

/** Horizontal decay shake on `effectX`. */
export function runShake(
  effectX: SharedValue<number>,
  amplitude: number,
  reduced: boolean,
) {
  cancelAnimation(effectX);
  if (reduced) {
    effectX.value = 0;
    return;
  }
  const a = amplitude;
  const duration = amplitude <= motion.noteShakeAmplitude ? motion.noteShakeMs : motion.shakeMs;
  const step = Math.round(duration / 5);
  effectX.value = withSequence(
    withTiming(-a, { duration: step, easing: easeOut }),
    withTiming(a * 0.75, { duration: step, easing: easeOut }),
    withTiming(-a * 0.5, { duration: step, easing: easeOut }),
    withTiming(a * 0.35, { duration: step, easing: easeOut }),
    withTiming(0, { duration: step, easing: easeOut }),
  );
}

/** Brief card scale pulse for a correct verdict. */
export function runCelebrateScale(effectScale: SharedValue<number>, reduced: boolean) {
  cancelAnimation(effectScale);
  if (reduced) {
    effectScale.value = 1;
    return;
  }
  const half = Math.round(motion.celebrateScaleMs / 2);
  effectScale.value = withSequence(
    withTiming(motion.celebrateScalePeak, { duration: half, easing: easeOut }),
    withTiming(1, { duration: half, easing: easeOut }),
  );
}

export function runVerdictPop(scale: SharedValue<number>, reduced: boolean) {
  cancelAnimation(scale);
  if (reduced) {
    scale.value = 1;
    return;
  }
  const half = Math.round(motion.verdictPopMs / 2);
  scale.value = withSequence(
    withTiming(motion.verdictPopPeak, { duration: half, easing: easeOut }),
    withTiming(1, { duration: half, easing: easeOut }),
  );
}

export function runFabPop(scale: SharedValue<number>, reduced: boolean) {
  cancelAnimation(scale);
  if (reduced) {
    scale.value = 1;
    return;
  }
  const half = Math.round(motion.fabPopMs / 2);
  scale.value = withSequence(
    withTiming(motion.fabPopPeak, { duration: half, easing: easeOut }),
    withTiming(1, { duration: half, easing: easeOut }),
  );
}

export function runNudge(translateX: SharedValue<number>, reduced: boolean) {
  cancelAnimation(translateX);
  if (reduced) {
    translateX.value = 0;
    return;
  }
  const d = motion.nudgeDistance;
  const step = Math.round(motion.nudgeMs / 4);
  translateX.value = withRepeat(
    withSequence(
      withTiming(-d, { duration: step, easing: easeOut }),
      withTiming(0, { duration: step, easing: easeOut }),
    ),
    2,
    false,
  );
}

export function runExit(
  translateX: SharedValue<number>,
  screenWidth: number,
  onDone: () => void,
  reduced: boolean,
) {
  cancelAnimation(translateX);
  const target = -screenWidth * 1.1;
  if (reduced) {
    translateX.value = target;
    onDone();
    return;
  }
  translateX.value = withTiming(target, { duration: motion.exitMs, easing: easeOut }, (finished) => {
    if (finished) {
      runOnJS(onDone)();
    }
  });
}

export function runEnter(
  translateX: SharedValue<number>,
  opacity: SharedValue<number>,
  reduced: boolean,
) {
  cancelAnimation(translateX);
  cancelAnimation(opacity);
  if (reduced) {
    translateX.value = 0;
    opacity.value = 1;
    return;
  }
  translateX.value = motion.enterOffset;
  opacity.value = 0.6;
  translateX.value = withTiming(0, { duration: motion.enterMs, easing: easeOut });
  opacity.value = withTiming(1, { duration: motion.enterMs, easing: easeOut });
}