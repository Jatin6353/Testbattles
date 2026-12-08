/* Test Battle service worker.
   - App files: network first (updates reach students at once), cache as offline fallback.
   - Google Fonts: cached after first load so the look stays the same offline.
   - Everything else (banner.json, version.json on GitHub etc.) is left untouched.
   Change V only when you want to force-clear the old cache. */
var V = 'tb-v1', FONTS = 'tb-fonts-v1';
var CORE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) {
    return Promise.all(CORE.map(function (u) { return c.add(u).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== V && k !== FONTS; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var u = new URL(r.url);

  if (u.origin === self.location.origin) {
    e.respondWith(
      fetch(r, { cache: 'no-cache' }).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(V).then(function (c) { c.put(r, copy); }).catch(function () {});
        }
        return res;
      }).catch(function () {
        return caches.match(r, { ignoreSearch: true }).then(function (m) {
          return m || (r.mode === 'navigate' ? caches.match('./index.html') : Response.error());
        });
      })
    );
    return;
  }

  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(FONTS).then(function (c) {
        return c.match(r).then(function (m) {
          var net = fetch(r).then(function (res) {
            if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone()).catch(function () {});
            return res;
          }).catch(function () { return m; });
          return m || net;
        });
      })
    );
  }
});
