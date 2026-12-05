// Copies a picked image into the app document directory and returns a durable local file URI.
// Cover sync is out of scope; these URIs stay on the device.

import { Directory, File, Paths } from 'expo-file-system';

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
