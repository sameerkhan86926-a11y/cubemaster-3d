const CACHE_NAME = 'cubemaster-v4';
const ASSETS = [
    './',
    './index.html',
    './2x2.html',
    './4x4.html',
    './pyraminx.html',
    './about.html',
    './contact.html',
    './privacy.html',
    './terms.html',
    './disclaimer.html',
    './sitemap.html',
    './beginner-guide.html',
    './notation-guide.html',
    './puzzle-tips.html',
    './style.css',
    './script.js',
    './script-2x2.js',
    './script-4x4.js',
    './script-pyraminx.js',
    './manifest.json',
    './favicon.svg',
    './icon-192.png',
    './icon-512.png'
];

self.addEventListener('install', event => {
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache =>
            Promise.allSettled(ASSETS.map(asset => cache.add(asset)))
        )
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET') return;

    const url = new URL(event.request.url);
    if (url.origin !== location.origin) return;

    const isCode = ['document', 'script', 'style', 'worker'].includes(event.request.destination);

    if (isCode) {
        // Network-first: site updates turant dikhein, offline par cache fallback.
        event.respondWith(
            fetch(event.request).then(response => {
                const copy = response.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
                return response;
            }).catch(async () => {
                const cached = await caches.match(event.request);
                if (cached) return cached;
                if (event.request.destination === 'document') {
                    return caches.match(new URL('index.html', self.registration.scope).href);
                }
                return Response.error();
            })
        );
        return;
    }

    // Images/icons: cache-first, background me refresh.
    event.respondWith(
        caches.match(event.request).then(cached => {
            const network = fetch(event.request).then(response => {
                const copy = response.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
                return response;
            }).catch(() => cached);
            return cached || network;
        })
    );
});
