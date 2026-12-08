// Copies a picked image into the app document directory and returns a durable local file URI.
// Cover sync is out of scope; these URIs stay on the device.

import { Directory, File, Paths } from 'expo-file-system';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { decode } from 'jpeg-js';

import { toneFromRgba, type CoverTone } from '@/domain';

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

/** Downscale the cover and read the bottom band once. The tile only stores light or dark. */
export async function sampleCoverTone(uri: string): Promise<CoverTone | null> {
  try {
    const image = await manipulateAsync(uri, [{ resize: { width: 16 } }], {
      compress: 0.7,
      format: SaveFormat.JPEG,
      base64: true,
    });
    if (!image.base64) {
      return null;
    }
    const bytes = base64Bytes(image.base64);
    const decoded = decode(bytes, { useTArray: true, formatAsRGBA: true });
    return toneFromRgba(decoded.data, decoded.width, decoded.height);
  } catch {
    return null;
  }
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
