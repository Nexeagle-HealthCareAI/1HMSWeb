/* Team chat notifications, loaded into the 1HMS service worker (vite.config.ts, workbox.importScripts).
   The server sends only who wrote and in which chat, never the message or a patient. */
self.addEventListener('push', function (event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = {}; }
  var title = data.title || '1HMS';
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || 'You have a new message.',
    tag: data.tag || 'chat',
    renotify: true,
    requireInteraction: !!data.urgent,
    icon: '/Logo.png',
    badge: '/Logo.png',
    data: { url: data.url || '/chat' },
  }));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var url = new URL((event.notification.data && event.notification.data.url) || '/chat', self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (wins) {
    for (var i = 0; i < wins.length; i++) {
      var w = wins[i];
      if (new URL(w.url).origin === self.location.origin && 'focus' in w) {
        return w.focus().then(function (f) { return f && 'navigate' in f ? f.navigate(url) : f; });
      }
    }
    return self.clients.openWindow ? self.clients.openWindow(url) : undefined;
  }));
});
