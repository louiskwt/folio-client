// Native: the Expo SQLite file. Web uses open-database.web.ts (sql.js + IndexedDB).

import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';

export async function openFolioDatabase(): Promise<SQLiteDatabase> {
  return openDatabaseSync('folio.db');
}
