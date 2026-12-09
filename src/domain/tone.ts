// Cover title color from the pixels behind the title. List render only reads the stored color.

import type { CoverTone } from './types';

export type { CoverTone };

export const COVER_INK = '#1a1c1a';
export const COVER_PAPER = '#ffffff';

const INK = { red: 0x1a, green: 0x1c, blue: 0x1a };
const PAPER = { red: 255, green: 255, blue: 255 };
const MIN_CONTRAST = 4.5;

type Rgb = { red: number; green: number; blue: number };

function linear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(color: Rgb): number {
  return 0.2126 * linear(color.red) + 0.7152 * linear(color.green) + 0.0722 * linear(color.blue);
}

function contrast(left: Rgb, right: Rgb): number {
  const lighter = Math.max(luminance(left), luminance(right));
  const darker = Math.min(luminance(left), luminance(right));
  return (lighter + 0.05) / (darker + 0.05);
}

function saturation(color: Rgb): number {
  const max = Math.max(color.red, color.green, color.blue);
  const min = Math.min(color.red, color.green, color.blue);
  if (max === 0) {
    return 0;
  }
  return (max - min) / max;
}

function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  return {
    red: from.red + (to.red - from.red) * amount,
    green: from.green + (to.green - from.green) * amount,
    blue: from.blue + (to.blue - from.blue) * amount,
  };
}

function hex(color: Rgb): `#${string}` {
  const channel = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, '0');
  return `#${channel(color.red)}${channel(color.green)}${channel(color.blue)}`;
}

function pixelAt(data: Uint8Array, width: number, x: number, y: number): Rgb {
  const index = (y * width + x) * 4;
  return { red: data[index] ?? 0, green: data[index + 1] ?? 0, blue: data[index + 2] ?? 0 };
}

function mean(colors: Rgb[]): Rgb {
  let red = 0;
  let green = 0;
  let blue = 0;
  for (const color of colors) {
    red += color.red;
    green += color.green;
    blue += color.blue;
  }
  const count = colors.length || 1;
  return { red: red / count, green: green / count, blue: blue / count };
}

/** The band the centered title actually covers. */
function centerColors(data: Uint8Array, width: number, height: number): Rgb[] {
  const x0 = Math.floor(width * 0.28);
  const x1 = Math.max(x0 + 1, Math.ceil(width * 0.72));
  const y0 = Math.floor(height * 0.36);
  const y1 = Math.max(y0 + 1, Math.ceil(height * 0.64));
  const colors: Rgb[] = [];
  for (let y = y0; y < y1 && y < height; y += 1) {
    for (let x = x0; x < x1 && x < width; x += 1) {
      colors.push(pixelAt(data, width, x, y));
    }
  }
  return colors;
}

/** Most common saturated color in the picture, so a white center can still borrow its purple or red. */
function accentColor(data: Uint8Array, width: number, height: number): Rgb | null {
  const buckets = new Map<string, { color: Rgb; count: number }>();
  const pixels = width * height;
  for (let pixel = 0; pixel < pixels; pixel += 1) {
    const color = pixelAt(data, width, pixel % width, Math.floor(pixel / width));
    if (saturation(color) < 0.35) {
      continue;
    }
    const key = `${Math.round(color.red / 32)}:${Math.round(color.green / 32)}:${Math.round(color.blue / 32)}`;
    const bucket = buckets.get(key);
    if (bucket) {
      bucket.count += 1;
    } else {
      buckets.set(key, { color, count: 1 });
    }
  }
  let best: { color: Rgb; count: number } | null = null;
  for (const bucket of buckets.values()) {
    if (!best || bucket.count > best.count) {
      best = bucket;
    }
  }
  if (!best || best.count < 2) {
    return null;
  }
  return best.color;
}

function neutral(center: Rgb): Rgb {
  return contrast(INK, center) >= contrast(PAPER, center) ? INK : PAPER;
}

/** Push the picture's own hue darker or lighter until it clears the center. */
function shadeForCenter(accent: Rgb, center: Rgb): Rgb | null {
  let best: Rgb | null = null;
  let bestContrast = 0;
  const seeds = [accent, mix(accent, INK, 0.45), mix(accent, PAPER, 0.45)];
  for (const seed of seeds) {
    for (let step = 0; step <= 8; step += 1) {
      const amount = step / 8;
      for (const target of [INK, PAPER]) {
        const color = mix(seed, target, amount);
        if (saturation(color) < 0.28) {
          continue;
        }
        const ratio = contrast(color, center);
        if (ratio > bestContrast) {
          best = color;
          bestContrast = ratio;
        }
      }
    }
  }
  return best && bestContrast >= MIN_CONTRAST ? best : null;
}

/** A #rrggbb that stays readable on the center of the cover. */
export function titleColorFromRgba(data: Uint8Array, width: number, height: number): `#${string}` {
  if (width <= 0 || height <= 0) {
    return COVER_INK;
  }
  const centerSamples = centerColors(data, width, height);
  const center = mean(centerSamples.length > 0 ? centerSamples : [INK]);
  const accent = accentColor(data, width, height);
  const hued = accent ? shadeForCenter(accent, center) : null;
  return hex(hued ?? neutral(center));
}

export function coverTitleColor(tone: string | null | undefined): string {
  if (tone && /^#[0-9a-f]{6}$/i.test(tone)) {
    return tone;
  }
  return tone === 'light' ? COVER_INK : COVER_PAPER;
}
