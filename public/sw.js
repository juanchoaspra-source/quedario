// Service worker mínimo: Quedario necesita conexión; sin red muestra un aviso.
const CACHE = 'quedario-offline-2';
const OFFLINE = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([OFFLINE, '/offline.css', '/icons/icon-192.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE)));
});

// Avisos del chat. Al pulsarlos se abre el grupo; si Quedario ya está abierto, se reutiliza esa ventana.
self.addEventListener('push', (event) => {
  let notice = {};
  try { notice = event.data.json(); } catch { /* Aviso sin contenido. */ }
  const title = notice.title || 'Quedario';
  event.waitUntil(self.registration.showNotification(title, {
    body: notice.count > 1 ? `${notice.count} ${notice.many || 'mensajes nuevos'}\n${notice.body || ''}` : notice.body || 'Hay novedades en tus grupos.',
    icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: notice.tag || 'quedario', renotify: true, lang: 'es', data: { url: notice.url || '/' },
  }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (open) => {
    if (!open.length) return self.clients.openWindow(url.href);
    await open[0].focus();
    open[0].postMessage({ type: 'abrir', url: url.pathname + url.hash });
  }));
});
