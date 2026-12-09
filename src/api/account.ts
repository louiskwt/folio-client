// Catalog account. Sign-in stores the bearer token that discovery requests send.

import { clearSession, readAccount, readToken, saveSession, type Account } from './session';

export type { Account };

function baseUrl(): string {
  return (process.env.EXPO_PUBLIC_FOLIO_API ?? '').replace(/\/$/, '');
}

function detailMessage(detail: unknown): string | null {
  if (typeof detail === 'string' && detail.length > 0) {
    return detail;
  }
  if (!Array.isArray(detail)) {
    return null;
  }
  for (const item of detail) {
    if (typeof item !== 'object' || item === null || !('msg' in item)) {
      continue;
    }
    const msg = item.msg;
    if (typeof msg === 'string' && msg.length > 0) {
      return msg;
    }
  }
  return null;
}

async function failureMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: unknown };
    return detailMessage(body.detail) ?? fallback;
  } catch {
    // The body was not JSON.
  }
  return fallback;
}

export async function loadAccount(): Promise<Account | null> {
  const token = await readToken();
  if (!token) {
    return null;
  }
  const root = baseUrl();
  if (!root) {
    return readAccount();
  }
  let response: Response;
  try {
    response = await fetch(`${root}/v1/auth/me`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    });
  } catch {
    return readAccount();
  }
  if (response.status === 401) {
    await clearSession();
    return null;
  }
  if (!response.ok) {
    return readAccount();
  }
  const body = (await response.json()) as Partial<Account>;
  if (!body.id || !body.email || !body.name) {
    return readAccount();
  }
  const account = { id: body.id, email: body.email, name: body.name };
  await saveSession(token, account);
  return account;
}

async function storeSession(response: Response, fallback: string): Promise<Account> {
  if (!response.ok) {
    throw new Error(await failureMessage(response, fallback));
  }
  const body = (await response.json()) as { token?: string; user?: Partial<Account> };
  const user = body.user;
  if (!body.token || !user?.id || !user.email || !user.name) {
    throw new Error(fallback);
  }
  const account = { id: user.id, email: user.email, name: user.name };
  await saveSession(body.token, account);
  return account;
}

export async function registerAccount(input: {
  email: string;
  password: string;
  name: string;
  inviteCode: string;
}): Promise<Account> {
  const response = await fetch(`${baseUrl()}/v1/auth/register`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return storeSession(response, 'Could not create the account.');
}

export async function loginAccount(input: { email: string; password: string }): Promise<Account> {
  const response = await fetch(`${baseUrl()}/v1/auth/login`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return storeSession(response, 'Could not sign in.');
}

export async function logoutAccount(): Promise<void> {
  const token = await readToken();
  const root = baseUrl();
  if (token && root) {
    try {
      await fetch(`${root}/v1/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // Drop the local session even when the server cannot be reached.
    }
  }
  await clearSession();
}
