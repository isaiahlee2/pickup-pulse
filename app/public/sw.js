// Shows Pickup Pulse notifications while the site is closed. Nothing else: no caching, so updates always load fresh.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { /* still show something: browsers require it */ }
  event.waitUntil(self.registration.showNotification(d.title || 'Pickup Pulse', {
    body: d.body || 'Something’s happening. Tap to see.',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    tag: d.tag || undefined,      // a newer alert about the same thing replaces the old one
    renotify: !!d.tag,
    data: { url: typeof d.url === 'string' && d.url.startsWith('/') && !d.url.startsWith('//') ? d.url : '/' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || '/';
  event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!open.length) return self.clients.openWindow(url);
    const win = open.find((c) => c.focused) || open[0];
    win.postMessage({ type: 'open', url });
    try { await win.focus(); } catch { /* some browsers refuse; the page has already moved */ }
  })());
});
