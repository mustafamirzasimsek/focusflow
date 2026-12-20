/* Notification-only worker. No fetch interception, cache, push or user data. */
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener('notificationclick', (event) => {
  if (event.notification.tag !== 'butino-pomodoro') return;
  event.notification.close();
  const home = new URL('../', self.registration.scope);
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(({ url }) => {
      const page = new URL(url);
      return page.origin === home.origin && page.pathname.startsWith(home.pathname);
    });
    if (existing) await existing.focus();
    else await self.clients.openWindow(home.href);
  })());
});
