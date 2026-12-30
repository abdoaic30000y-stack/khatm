/* Service Worker لمنصة ختم — cache-first للأصول الثابتة مع تحديث في الخلفية (stale-while-revalidate) */
const CACHE = 'khatm-v2';
const ASSETS = [
  './', 'index.html', 'list.html', 'item.html', 'contact.html', 'verify.html', 'assistant.html',
  'login.html', 'register.html', 'member.html', 'requests.html',
  'admin.html', 'admin-content.html', 'admin-members.html', 'admin-requests.html',
  'admin-complaints.html', 'admin-notifications.html', 'admin-audit.html', 'admin-reports.html',
  'manifest.json',
  'css/fonts.css', 'css/tokens.css', 'css/base.css', 'css/components.css',
  'js/icons.js', 'js/util.js', 'js/db.js', 'js/auth.js', 'js/content.js', 'js/member.js',
  'js/assistant.js', 'js/layout.js', 'js/admin.js',
  'js/pages/home.js', 'js/pages/list.js', 'js/pages/item.js', 'js/pages/contact.js',
  'js/pages/verify.js', 'js/pages/login.js', 'js/pages/register.js', 'js/pages/assistant.js',
  'js/pages/member.js', 'js/pages/requests.js',
  'js/pages/admin-dashboard.js', 'js/pages/admin-content.js', 'js/pages/admin-members.js',
  'js/pages/admin-requests.js', 'js/pages/admin-complaints.js', 'js/pages/admin-notifications.js',
  'js/pages/admin-audit.js', 'js/pages/admin-reports.js',
  'js/vendor/chart.umd.js', 'js/vendor/qrcode.js',
  'data/members.json', 'data/users.json', 'data/content.json', 'data/requests.json',
  'data/complaints.json', 'data/notifications.json', 'data/faq.json',
  'fonts/ibm-plex-sans-arabic-400-arabic.woff2', 'fonts/ibm-plex-sans-arabic-400-latin.woff2',
  'fonts/ibm-plex-sans-arabic-500-arabic.woff2', 'fonts/ibm-plex-sans-arabic-500-latin.woff2',
  'fonts/ibm-plex-sans-arabic-600-arabic.woff2', 'fonts/ibm-plex-sans-arabic-600-latin.woff2',
  'fonts/ibm-plex-sans-arabic-700-arabic.woff2', 'fonts/ibm-plex-sans-arabic-700-latin.woff2',
  'icons/favicon.svg', 'icons/192.png', 'icons/512.png', 'icons/512-maskable.png',
  'icons/apple-touch-icon.png', 'icons/favicon-32.png', 'icons/favicon-16.png',
  'assets/brand/syndicate-logo.jpg', 'assets/brand/syndicate-building.jpg',
  'assets/brand/syndicate-building-900.jpg', 'assets/brand/syndicate-sign.jpg',
  'assets/covers/news.svg', 'assets/covers/committee.svg', 'assets/covers/offer.svg',
  'assets/covers/job.svg', 'assets/covers/book.svg', 'assets/covers/edu.svg',
  'assets/files/safety-guide.pdf', 'assets/files/project-management.pdf',
  'assets/files/digital-transformation.pdf', 'assets/files/architectural-drawings.pdf',
  'assets/files/entrepreneurship.pdf', 'assets/files/hr-guide.pdf'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(cached => {
      const network = fetch(req)
        .then(res => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()));
      return cached || network;
    })
  );
});
