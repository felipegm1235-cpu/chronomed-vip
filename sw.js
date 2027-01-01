const CACHE_NAME = 'chronomed-vip-v780';
const ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS.slice(0, 2))
    .then(() => Promise.allSettled(ASSETS.slice(2).map((a) => c.add(a))))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('chronomed-vip-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  let reqUrl;
  try {
    reqUrl = new URL(e.request.url);
  } catch (err) {
    return;
  }
  if (reqUrl.protocol !== 'http:' && reqUrl.protocol !== 'https:') return;
  // Never intercept Supabase API/Storage or version.json OTA checks
  if (e.request.url.includes('supabase.co') || e.request.url.includes('version.json') || e.request.url.includes('app.json')) return;
  const isDoc = e.request.mode === 'navigate' || e.request.url.endsWith('.html') || e.request.url.endsWith('/chronomed-vip/');
  const req = isDoc ? new Request(e.request, { cache: 'reload' }) : e.request;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(isDoc ? './index.html' : e.request, clone));
        }
        return res;
      })
      .catch(() =>
        caches.match(e.request, { ignoreSearch: true })
          .then((hit) => hit || (isDoc ? caches.match('./index.html') : undefined))
      )
  );
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('push', (event) => {
  let data = { title: 'ChronoMed VIP', body: 'Tenés una actualización de tu médico.', url: './', category: '', event_id: '' };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch (e) {
    if (event.data) data.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'ChronoMed VIP', {
      body: data.body || '',
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: data.tag || data.event_id || 'chronomed-vip',
      renotify: true,
      data: {
        url: data.url || './',
        category: data.category || '',
        event_id: data.event_id || ''
      }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.startsWith(self.registration.scope) && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});
