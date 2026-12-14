// Web store: sql.js on the main thread (no SharedArrayBuffer) and the SQLite file in IndexedDB.
// Screens keep calling getAllSync / runSync after prepareDatabase() has loaded the file.

import type { Database, SqlValue } from 'sql.js';
import initSqlJs from 'sql.js/dist/sql-wasm-browser.js';

const IDB_NAME = 'folio';
const IDB_STORE = 'kv';
const IDB_KEY = 'folio.db';
const WASM_URL = '/sql-wasm.wasm';

type BindValue = SqlValue | boolean | undefined;

export type WebDatabase = {
  execSync(source: string): void;
  runSync(source: string, ...params: unknown[]): { lastInsertRowId: number; changes: number };
  getFirstSync<T>(source: string, ...params: unknown[]): T | null;
  getAllSync<T>(source: string, ...params: unknown[]): T[];
  withTransactionSync(task: () => void): void;
};

export async function openFolioDatabase(): Promise<WebDatabase> {
  const [SQL, stored] = await Promise.all([loadSqlModule(), loadStoredBytes()]);
  const sqlite = stored ? new SQL.Database(stored) : new SQL.Database();
  return createAdapter(sqlite);
}

async function loadSqlModule() {
  const wasmResponse = await fetch(WASM_URL);
  if (!wasmResponse.ok) {
    throw new Error(`Folio could not load ${WASM_URL} (${wasmResponse.status})`);
  }
  const wasmBinary = await wasmResponse.arrayBuffer();
  return initSqlJs({ wasmBinary });
}

function createAdapter(sqlite: Database): WebDatabase {
  let txDepth = 0;
  let persistChain = Promise.resolve();

  function persist() {
    if (txDepth > 0) return;
    const bytes = Uint8Array.from(sqlite.export());
    persistChain = persistChain
      .then(() => saveStoredBytes(bytes))
      .catch(() => {});
  }

  function onHidden() {
    persist();
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') onHidden();
    });
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', onHidden);
  }

  return {
    execSync(source: string) {
      sqlite.run(source);
      persist();
    },
    runSync(source: string, ...params: unknown[]) {
      const bound = normalizeParams(params);
      if (bound == null) sqlite.run(source);
      else sqlite.run(source, bound);
      persist();
      return { lastInsertRowId: 0, changes: sqlite.getRowsModified() };
    },
    getFirstSync<T>(source: string, ...params: unknown[]) {
      const rows = selectRows<T>(sqlite, source, normalizeParams(params));
      return rows[0] ?? null;
    },
    getAllSync<T>(source: string, ...params: unknown[]) {
      return selectRows<T>(sqlite, source, normalizeParams(params));
    },
    withTransactionSync(task: () => void) {
      if (txDepth === 0) sqlite.run('BEGIN');
      txDepth += 1;
      try {
        task();
        txDepth -= 1;
        if (txDepth === 0) {
          sqlite.run('COMMIT');
          persist();
        }
      } catch (error) {
        txDepth -= 1;
        if (txDepth === 0) sqlite.run('ROLLBACK');
        throw error;
      }
    },
  };
}

function selectRows<T>(sqlite: Database, source: string, params: SqlValue[] | Record<string, SqlValue> | null): T[] {
  const statement = sqlite.prepare(source);
  try {
    if (params) statement.bind(params);
    const rows: T[] = [];
    while (statement.step()) {
      rows.push(statement.getAsObject() as T);
    }
    return rows;
  } finally {
    statement.free();
  }
}

function normalizeParams(params: unknown[]): SqlValue[] | Record<string, SqlValue> | null {
  if (params.length === 0) return null;
  const first = params[0];
  if (params.length === 1 && Array.isArray(first)) {
    return first.map((value) => toSqlValue(value as BindValue));
  }
  if (
    params.length === 1 &&
    first != null &&
    typeof first === 'object' &&
    !(first instanceof Uint8Array)
  ) {
    const named: Record<string, SqlValue> = {};
    for (const [key, value] of Object.entries(first as Record<string, BindValue>)) {
      named[key] = toSqlValue(value);
    }
    return named;
  }
  return params.map((value) => toSqlValue(value as BindValue));
}

function toSqlValue(value: BindValue): SqlValue {
  if (value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value;
}

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(IDB_STORE)) {
        request.result.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
  });
}

async function loadStoredBytes(): Promise<Uint8Array | null> {
  const db = await openIdb();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(IDB_KEY);
      request.onsuccess = () => resolve(asBytes(request.result));
      request.onerror = () => reject(request.error ?? new Error('IndexedDB read failed'));
    });
  } finally {
    db.close();
  }
}

async function saveStoredBytes(bytes: Uint8Array): Promise<void> {
  const db = await openIdb();
  try {
    const payload = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(payload, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'));
    });
  } finally {
    db.close();
  }
}

function asBytes(value: unknown): Uint8Array | null {
  if (value == null) return null;
  if (value instanceof Uint8Array) return value.byteLength > 0 ? value : null;
  if (value instanceof ArrayBuffer) return value.byteLength > 0 ? new Uint8Array(value) : null;
  return null;
}
