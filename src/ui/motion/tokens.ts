import { Easing } from 'react-native-reanimated';

export const motion = {
  pressScale: 0.985,
  flipMs: 450,
  crossfadeMs: 180,
  shakeMs: 320,
  noteShakeMs: 150,
  celebrateScaleMs: 380,
  burstMs: 480,
  fabPopMs: 280,
  exitMs: 240,
  enterMs: 280,
  enterOffset: 48,
  nudgeMs: 900,
  nudgeDistance: 6,
  shakeAmplitude: 14,
  noteShakeAmplitude: 6,
  celebrateScalePeak: 1.06,
  fabPopPeak: 1.12,
  verdictPopMs: 320,
  verdictPopPeak: 1.08,
} as const;

export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);

export const springSnap = { damping: 22, stiffness: 260 } as const;