// Reminder snapshot and Web Push subscription against SynapseCore.
// No-ops when EXPO_PUBLIC_FOLIO_API is unset or the learner is signed out.

import { loadDueSnapshot } from '@/db/memory';
import { getReminderPrefs } from '@/db/profile';
import type { DueSnapshot } from '@/domain';

import { discoveryConfigured } from './discovery';
import { readToken } from './session';

function baseUrl(): string {
  return (process.env.EXPO_PUBLIC_FOLIO_API ?? '').replace(/\/$/, '');
}

function localTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

async function authHeaders(): Promise<HeadersInit | null> {
  const token = await readToken();
  if (!token || !discoveryConfigured()) {
    return null;
  }
  return { Accept: 'application/json', Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}

export async function fetchVapidPublicKey(): Promise<string | null> {
  const root = baseUrl();
  if (!root) {
    return null;
  }
  try {
    const response = await fetch(`${root}/v1/push/vapid`, { headers: { Accept: 'application/json' } });
    if (!response.ok) {
      return null;
    }
    const body = (await response.json()) as { publicKey?: string };
    return body.publicKey && body.publicKey.length > 0 ? body.publicKey : null;
  } catch {
    return null;
  }
}

export async function registerPushSubscription(keys: {
  endpoint: string;
  p256dh: string;
  auth: string;
}): Promise<void> {
  const headers = await authHeaders();
  if (!headers) {
    throw new Error('Sign in to turn on reminders.');
  }
  const response = await fetch(`${baseUrl()}/v1/push/subscribe`, {
    method: 'POST',
    headers,
    body: JSON.stringify(keys),
  });
  if (!response.ok) {
    throw new Error('Could not save the reminder subscription.');
  }
}

export async function unregisterPushSubscription(endpoint: string): Promise<void> {
  const headers = await authHeaders();
  if (!headers) {
    return;
  }
  try {
    await fetch(`${baseUrl()}/v1/push/unsubscribe`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ endpoint }),
    });
  } catch {
    // Local unsubscribe still stands.
  }
}

export async function putReminderSnapshot(
  snapshot: DueSnapshot,
  studyHourMinutes: number,
): Promise<void> {
  const headers = await authHeaders();
  if (!headers) {
    return;
  }
  await fetch(`${baseUrl()}/v1/reminders`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      nextPracticeDue: snapshot.nextPracticeDue,
      nextReviewDue: snapshot.nextReviewDue,
      practiceWaiting: snapshot.practiceWaiting,
      reviewWaiting: snapshot.reviewWaiting,
      timezone: localTimeZone(),
      studyHourMinutes,
    }),
  });
}

export async function syncDueSnapshot(): Promise<void> {
  if (!discoveryConfigured()) {
    return;
  }
  const prefs = getReminderPrefs();
  if (!prefs.enabled) {
    return;
  }
  const token = await readToken();
  if (!token) {
    return;
  }
  try {
    await putReminderSnapshot(loadDueSnapshot(), prefs.studyHourMinutes);
  } catch {
    // Foreground sync is best-effort; the next open retries.
  }
}
