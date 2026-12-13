/**
 * Newy Common - Optional Gateway Configuration Loader
 * Reads apiBaseUrl from ./config.json only when running in standalone static status mode
 * (data-static-status="true"), avoiding any extra network requests in same-origin MVC apps.
 */
let cachedBaseUrl = null;
export async function getApiBaseUrl() {
    if (cachedBaseUrl !== null) {
        return cachedBaseUrl;
    }
    if (typeof document === 'undefined' || document.documentElement.dataset.staticStatus !== 'true') {
        cachedBaseUrl = '';
        return cachedBaseUrl;
    }
    try {
        const res = await fetch(`./config.json?t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
            const data = (await res.json());
            cachedBaseUrl = typeof data.apiBaseUrl === 'string'
                ? data.apiBaseUrl.trim().replace(/\/+$/, '')
                : '';
            return cachedBaseUrl;
        }
    }
    catch (err) {
        console.warn('[Newy Config] Failed to load ./config.json:', err);
    }
    cachedBaseUrl = '';
    return cachedBaseUrl;
}
