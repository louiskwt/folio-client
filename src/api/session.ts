// Session token for the catalog. Native builds keep it in the secure store.
// Expo web has no secure store, so the same key lives in localStorage there.

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'folio.session.token';
const USER_KEY = 'folio.session.user';

export type Account = {
  id: string;
  email: string;
  name: string;
};

function webStorage(): Storage | null {
  if (Platform.OS !== 'web' || typeof localStorage === 'undefined') {
    return null;
  }
  return localStorage;
}

async function readValue(key: string): Promise<string | null> {
  const storage = webStorage();
  if (storage) {
    return storage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function writeValue(key: string, value: string): Promise<void> {
  const storage = webStorage();
  if (storage) {
    storage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteValue(key: string): Promise<void> {
  const storage = webStorage();
  if (storage) {
    storage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function readToken(): Promise<string | null> {
  const token = await readValue(TOKEN_KEY);
  return token && token.length > 0 ? token : null;
}

export async function hasSession(): Promise<boolean> {
  return (await readToken()) != null;
}

export async function readAccount(): Promise<Account | null> {
  const raw = await readValue(USER_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<Account>;
    if (!parsed.id || !parsed.email || !parsed.name) {
      return null;
    }
    return { id: parsed.id, email: parsed.email, name: parsed.name };
  } catch {
    return null;
  }
}

export async function saveSession(token: string, user: Account): Promise<void> {
  await writeValue(TOKEN_KEY, token);
  await writeValue(USER_KEY, JSON.stringify(user));
}

export async function clearSession(): Promise<void> {
  await deleteValue(TOKEN_KEY);
  await deleteValue(USER_KEY);
}
