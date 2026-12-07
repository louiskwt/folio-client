import { Easing } from 'react-native-reanimated';

export const motion = {
  pressScale: 0.985,
  /** Full Y rotation — long enough to read the turn without feeling laggy. */
  flipMs: 680,
  crossfadeMs: 300,
  flipPerspective: 880,
  /** Slight scale at edge-on so the card feels lifted off the table. */
  flipLiftPeak: 1.045,
  flipTiltDeg: 2.5,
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

/** Flip: ease in gently, dwell through the turn, settle on the new face. */
export const easeFlip = Easing.bezier(0.34, 0.02, 0.15, 1);

export const springSnap = { damping: 22, stiffness: 260 } as const;