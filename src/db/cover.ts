// Copies a picked image into the app document directory and returns a durable local file URI.
// Cover sync is out of scope; these URIs stay on the device.

import { Directory, File, Paths } from 'expo-file-system';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'jpeg-js';

import { titleColorFromRgba, type CoverTone } from '@/domain';
import { setCoverTone } from '@/db/decks';

const COVER_DIR = 'covers';

function coverDirectory(): Directory {
  const dir = new Directory(Paths.document, COVER_DIR);
  if (!dir.exists) {
    dir.create();
  }
  return dir;
}

export async function persistCoverImage(sourceUri: string, deckKey: string): Promise<string> {
  const dir = coverDirectory();
  const extension = extensionFromUri(sourceUri);
  const dest = new File(dir, `${deckKey}${extension}`);
  if (dest.exists) {
    dest.delete();
  }
  const source = new File(sourceUri);
  await source.copy(dest);
  return dest.uri;
}

/** Downscale the cover and choose a title color from the center once. The tile only stores that color. */
export async function sampleCoverTone(uri: string): Promise<CoverTone | null> {
  try {
    const image = await manipulateAsync(uri, [{ resize: { width: 32 } }], {
      compress: 0.7,
      format: SaveFormat.JPEG,
      base64: true,
    });
    if (!image.base64) {
      return null;
    }
    const bytes = base64Bytes(image.base64);
    const decoded = decode(bytes, { useTArray: true, formatAsRGBA: true });
    return titleColorFromRgba(decoded.data, decoded.width, decoded.height);
  } catch {
    return null;
  }
}

const sampled = new Map<string, CoverTone>();

/** Rewrite tones that were stored from the old bottom band. Does not touch updated_at, so library order stays put. */
export async function syncCoverTones(
  decks: readonly { id: string; coverUri: string | null; coverTone: CoverTone | null }[],
): Promise<boolean> {
  let changed = false;
  for (const deck of decks) {
    if (!deck.coverUri) {
      continue;
    }
    let tone = sampled.get(deck.coverUri);
    if (!tone) {
      tone = (await sampleCoverTone(deck.coverUri)) ?? undefined;
      if (tone) {
        sampled.set(deck.coverUri, tone);
      }
    }
    if (tone && tone !== deck.coverTone) {
      setCoverTone(deck.id, tone, false);
      changed = true;
    }
  }
  return changed;
}

function base64Bytes(value: string): Uint8Array {
  const binary = globalThis.atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function extensionFromUri(uri: string): string {
  const match = /\.([a-zA-Z0-9]+)(?:\?|$)/.exec(uri);
  if (!match) {
    return '.jpg';
  }
  const ext = match[1].toLowerCase();
  if (ext === 'png' || ext === 'jpg' || ext === 'jpeg' || ext === 'webp' || ext === 'heic') {
    return `.${ext === 'jpeg' ? 'jpg' : ext}`;
  }
  return '.jpg';
}
