"use strict";
(function (self) {
    const CACHE_NAME = 'newy-pwa-cache-v2';
    const getScopePath = () => {
        try {
            const scopeUrl = new URL(self.registration.scope);
            return scopeUrl.pathname.replace(/\/$/, '');
        }
        catch {
            return '';
        }
    };
    const scopePath = getScopePath();
    const SW_CONSTANTS = Object.freeze({
        DEFAULT_TITLE: 'Newy Notification',
        DEFAULT_BODY: 'You have a new update.',
        ROOT_URL: scopePath || '/',
        ICON_PATH: scopePath + '/icon-192.png',
        TAG_DEFAULT: 'newy-push-notification'
    });
    const PRECACHE_ASSETS = [
        ...(scopePath ? [scopePath, scopePath + '/'] : ['/']),
        scopePath + '/manifest.json',
        scopePath + '/favicon.png',
        scopePath + '/icon-192.png',
        scopePath + '/icon-512.png',
        scopePath + '/_content/Newy.App.Module.Common/lib/bootstrap/dist/css/bootstrap.min.css',
        scopePath + '/_content/Newy.App.Module.Common/lib/bootstrap/dist/js/bootstrap.bundle.min.js',
        scopePath + '/_content/Newy.App.Module.Common/css/site.css',
        scopePath + '/_content/Newy.App.Module.Common/js/site.js'
    ];
    self.addEventListener('install', (event) => {
        event.waitUntil(caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll([...PRECACHE_ASSETS]).catch((err) => {
                console.warn('[Newy PWA] Precache partially failed:', err);
            });
        }).then(() => self.skipWaiting()));
    });
    self.addEventListener('activate', (event) => {
        event.waitUntil(caches.keys().then((keys) => {
            return Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)));
        }).then(() => self.clients.claim()));
    });
    self.addEventListener('fetch', (event) => {
        const request = event.request;
        // Only intercept HTTP/HTTPS GET requests
        if (request.method !== 'GET' || !request.url.startsWith('http')) {
            return;
        }
        // Never intercept SignalR hub connections or API endpoints
        if (request.url.includes('/hub') || request.url.includes('/api/')) {
            return;
        }
        // 1. Navigation requests: Network First with cache & offline fallback
        if (request.mode === 'navigate') {
            event.respondWith(fetch(request)
                .then((response) => {
                if (response && response.status === 200) {
                    const copy = response.clone();
                    void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
                }
                return response;
            })
                .catch(async () => {
                const cached = await caches.match(request);
                if (cached)
                    return cached;
                const appRoot = scopePath || '/';
                const rootCached = (await caches.match(appRoot)) || (await caches.match(appRoot + '/'));
                if (rootCached)
                    return rootCached;
                return new Response('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Offline - Newy</title><link rel="stylesheet" href="/_content/Newy.App.Module.Common/lib/bootstrap/dist/css/bootstrap.min.css"><link rel="stylesheet" href="/_content/Newy.App.Module.Common/css/site.css"></head><body class="d-flex flex-column min-vh-100 justify-content-center align-items-center text-center p-4 bg-body"><div class="card border-0 rounded-4 bg-body-tertiary p-4 p-sm-5"><h1 class="display-6 fw-bold mb-3">You are offline</h1><p class="text-secondary mb-4">Please check your internet connection to continue using Newy.</p><button onclick="window.location.reload()" class="btn btn-primary rounded-pill px-4 py-2">Retry</button></div></body></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
            }));
            return;
        }
        // 2. Static web assets: Stale-While-Revalidate
        event.respondWith(caches.match(request).then((cachedResponse) => {
            const fetchPromise = fetch(request).then((networkResponse) => {
                if (networkResponse && networkResponse.status === 200) {
                    const copy = networkResponse.clone();
                    void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
                }
                return networkResponse;
            }).catch(() => cachedResponse ?? Response.error());
            return cachedResponse ?? fetchPromise;
        }));
    });
    self.addEventListener('push', (event) => {
        let payload = {
            title: SW_CONSTANTS.DEFAULT_TITLE,
            body: SW_CONSTANTS.DEFAULT_BODY,
            url: SW_CONSTANTS.ROOT_URL
        };
        if (event.data) {
            try {
                payload = event.data.json();
            }
            catch {
                payload.body = event.data.text();
            }
        }
        const title = payload.title || SW_CONSTANTS.DEFAULT_TITLE;
        const options = {
            body: payload.body || SW_CONSTANTS.DEFAULT_BODY,
            icon: payload.icon || SW_CONSTANTS.ICON_PATH,
            badge: payload.badge || SW_CONSTANTS.ICON_PATH,
            tag: payload.tag || SW_CONSTANTS.TAG_DEFAULT,
            renotify: true,
            requireInteraction: true,
            data: {
                url: payload.url || SW_CONSTANTS.ROOT_URL,
                timestamp: payload.timestamp || Date.now()
            }
        };
        event.waitUntil(self.registration.showNotification(title, options));
    });
    self.addEventListener('notificationclick', (event) => {
        event.notification.close();
        const data = event.notification.data;
        const targetUrl = (data && data.url) || SW_CONSTANTS.ROOT_URL;
        event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
            for (const client of windowClients) {
                if (client.url.includes(targetUrl) && 'focus' in client) {
                    return client.focus();
                }
            }
            if (self.clients.openWindow) {
                return self.clients.openWindow(targetUrl);
            }
            return undefined;
        }));
    });
})(self);
