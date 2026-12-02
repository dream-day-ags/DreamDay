/* Service worker de Dream Day (PWA).
   - Guarda el "shell" de la app para abrir sin conexión.
   - API: primero red, si no hay, usa la última copia guardada (offline).
   - Imágenes y archivos: primero caché, si no, red. */
const CACHE = 'dreamday-v3';
const SHELL = [
  '/', '/index.html', '/manifest.webmanifest',
  '/logo.png', '/favicon.png',
  '/pwa-192x192.png', '/pwa-512x512.png',
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Navegación (abrir una página): red primero; si no hay, el shell (SPA offline)
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(function () { return caches.match('/index.html'); }));
    return;
  }

  // Datos de la API: red primero y guarda copia; si falla, usa la copia guardada
  if (url.pathname.indexOf('/api/') !== -1) {
    e.respondWith(
      fetch(req).then(function (res) {
        const copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () { return caches.match(req); })
    );
    return;
  }

  // Resto (archivos, imágenes): caché primero; si no, red y guarda
  e.respondWith(
    caches.match(req).then(function (cached) {
      if (cached) return cached;
      return fetch(req).then(function (res) {
        // Las fotos de Cloudinary llegan como respuesta "opaca" (status 0): también se guardan
        var esFoto = url.hostname.indexOf('cloudinary') !== -1 && res && (res.status === 200 || res.type === 'opaque');
        var esPropio = res && res.status === 200 && url.origin === location.origin;
        if (esFoto || esPropio) {
          const copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return caches.match('/index.html'); });
    })
  );
});

// Al tocar una notificación: abre (o enfoca) la app en la página indicada
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var destino = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (lista) {
      for (var i = 0; i < lista.length; i++) {
        if ('focus' in lista[i]) { lista[i].navigate(destino); return lista[i].focus(); }
      }
      return self.clients.openWindow(destino);
    })
  );
});
