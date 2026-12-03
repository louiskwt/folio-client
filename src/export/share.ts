import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import type { BuiltExport } from '@/domain';

async function downloadInBrowser(file: BuiltExport): Promise<void> {
  const blob = new Blob([file.contents], { type: `${file.mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = file.filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function shareExport(file: BuiltExport): Promise<void> {
  if (Platform.OS === 'web') {
    await downloadInBrowser(file);
    return;
  }
  const destination = new File(Paths.cache, file.filename);
  if (destination.exists) {
    destination.delete();
  }
  destination.create();
  await destination.write(file.contents);
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(destination.uri, {
    mimeType: file.mimeType,
    UTI: file.uti,
    dialogTitle: file.filename,
  });
}
