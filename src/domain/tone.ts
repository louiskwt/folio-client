// Cover title color from the bottom band of a tiny decoded image. List render only reads the stored tone.

import type { CoverTone } from './types';

export type { CoverTone };

/** Light photos get dark type. Threshold is on 0–255 relative luminance. */
export function toneFromRgba(data: Uint8Array, width: number, height: number): CoverTone {
  if (width <= 0 || height <= 0) {
    return 'dark';
  }
  const startRow = Math.floor(height * 0.7);
  let sum = 0;
  let count = 0;
  for (let y = startRow; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const red = data[index] ?? 0;
      const green = data[index + 1] ?? 0;
      const blue = data[index + 2] ?? 0;
      sum += 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      count += 1;
    }
  }
  const average = count > 0 ? sum / count : 0;
  return average >= 160 ? 'light' : 'dark';
}
