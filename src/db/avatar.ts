// Copies a picked avatar into the app document directory. Local only; no sync.

import { Directory, File, Paths } from 'expo-file-system';

const AVATAR_DIR = 'avatars';
const AVATAR_FILE = 'profile';

function avatarDirectory(): Directory {
  const dir = new Directory(Paths.document, AVATAR_DIR);
  if (!dir.exists) {
    dir.create();
  }
  return dir;
}

export async function persistAvatarImage(sourceUri: string): Promise<string> {
  const dir = avatarDirectory();
  const extension = extensionFromUri(sourceUri);
  const dest = new File(dir, `${AVATAR_FILE}${extension}`);
  if (dest.exists) {
    dest.delete();
  }
  // Clear sibling extensions so only one avatar file remains.
  for (const ext of ['.jpg', '.png', '.webp', '.heic']) {
    if (ext === extension) continue;
    const sibling = new File(dir, `${AVATAR_FILE}${ext}`);
    if (sibling.exists) sibling.delete();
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
