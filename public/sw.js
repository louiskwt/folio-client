// Push-only. Do not intercept fetches: wa-sqlite needs COOP/COEP on the real document.

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = { title: 'Folio', body: 'Practice is ready', kind: 'practice' };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = {
        title: typeof parsed.title === 'string' ? parsed.title : payload.title,
        body: typeof parsed.body === 'string' ? parsed.body : payload.body,
        kind: typeof parsed.kind === 'string' ? parsed.kind : payload.kind,
      };
    }
  } catch {
    // Non-JSON payloads still show the default copy.
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      data: { kind: payload.kind },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const kind =
    event.notification.data && typeof event.notification.data.kind === 'string'
      ? event.notification.data.kind
      : 'practice';
  const target = new URL(`/?due=${encodeURIComponent(kind)}`, self.registration.scope).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of windows) {
        if (client.url.startsWith(self.registration.scope) && 'focus' in client) {
          await client.focus();
          client.postMessage({ type: 'folio-due', kind });
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});
