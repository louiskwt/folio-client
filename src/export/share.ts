import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { BuiltExport } from '@/domain';

export async function shareExport(file: BuiltExport): Promise<void> {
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
