"use strict";
// Apply Bootstrap color-scheme early to avoid FOUC: use system preference and respond to changes
(function () {
    'use strict';
    try {
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const applyTheme = (isDark) => {
            document.documentElement.setAttribute('data-bs-theme', isDark ? 'dark' : 'light');
            try {
                const themeMeta = document.querySelector('meta[name="theme-color"]:not([media])');
                if (themeMeta) {
                    themeMeta.setAttribute('content', isDark ? '#141218' : '#ffffff');
                }
            }
            catch {
                // ignore meta update failures
            }
        };
        // Apply initial theme ASAP
        applyTheme(mq.matches);
        // Listen for changes to system preference and update
        if (typeof mq.addEventListener === 'function') {
            mq.addEventListener('change', (e) => {
                applyTheme(e.matches);
            });
        }
        else if ('onchange' in mq) {
            // Older browsers support the onchange handler without the deprecated addListener API
            mq.onchange = (e) => {
                applyTheme(e.matches);
            };
        }
    }
    catch {
        // fail silently - theme will fallback to default
    }
    // Samsung One UI collapsible header fallback for browsers without native scroll-driven animations
    try {
        if (!window.matchMedia || !window.CSS || !CSS.supports || !CSS.supports('(animation-timeline: scroll()) and (animation-range: 0% 100%)')) {
            const updateOneUiHeaders = () => {
                const isNormalMobile = Boolean(window.matchMedia && window.matchMedia('(min-width: 381px) and (max-width: 767.98px) and (min-height: 601px)').matches);
                const headers = document.querySelectorAll('.one-ui-header');
                if (!headers.length)
                    return;
                if (!isNormalMobile) {
                    headers.forEach((h) => {
                        h.classList.remove('one-ui-collapsed');
                    });
                    return;
                }
                const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
                if (scrollY > 40) {
                    headers.forEach((h) => {
                        h.classList.add('one-ui-collapsed');
                    });
                }
                else {
                    headers.forEach((h) => {
                        h.classList.remove('one-ui-collapsed');
                    });
                }
            };
            window.addEventListener('scroll', updateOneUiHeaders, { passive: true });
            window.addEventListener('resize', updateOneUiHeaders, { passive: true });
        }
    }
    catch {
        // fail silently
    }
    // Material 3 Expressive Three-Dot Ambient Gesture Choreographer
    const initTriDotMotion = () => {
        try {
            if (!window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                return;
            }
            const dotGroups = document.querySelectorAll('.newy-tri-dots');
            if (!dotGroups.length) {
                return;
            }
            const gestures = [
                'm3-dots-wave',
                'm3-dots-wave-rev',
                'm3-dots-spin',
                'm3-dots-spin-ccw',
                'm3-dots-triangle',
                'm3-dots-triangle-spin',
                'm3-dots-triangle-inv-spin',
                'm3-dots-swap-outer',
                'm3-dots-carousel',
                'm3-dots-staircase',
                'm3-dots-staircase-desc',
                'm3-dots-vertical',
                'm3-dots-seesaw',
                'm3-dots-newton',
                'm3-dots-converge'
            ];
            const buildShuffledQueue = () => {
                const copy = [...gestures];
                for (let i = copy.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    const tmp = copy[i];
                    copy[i] = copy[j];
                    copy[j] = tmp;
                }
                return copy;
            };
            let queue = buildShuffledQueue();
            dotGroups.forEach((group) => {
                group.addEventListener('click', () => {
                    const paused = group.dataset.motionPaused === 'true';
                    group.dataset.motionPaused = paused ? 'false' : 'true';
                    if (!paused) {
                        group.classList.remove(...gestures);
                    }
                });
            });
            window.setInterval(() => {
                if (document.visibilityState === 'hidden' ||
                    window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                    return;
                }
                if (queue.length === 0) {
                    queue = buildShuffledQueue();
                }
                const gesture = queue.pop() || gestures[0];
                dotGroups.forEach((group) => {
                    if (group.classList.contains('newy-tri-dots-loading') || group.dataset.motionPaused === 'true') {
                        return;
                    }
                    group.classList.remove(...gestures);
                    void group.offsetWidth;
                    group.classList.add(gesture);
                    window.setTimeout(() => {
                        group.classList.remove(gesture);
                    }, 1350);
                });
            }, 9000);
        }
        catch {
            // fail silently
        }
    };
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initTriDotMotion);
    }
    else {
        initTriDotMotion();
    }
    // Register Service Worker for PWA offline capabilities and background sync
    try {
        if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
            window.addEventListener('load', () => {
                const isStaticStatus = document.documentElement.dataset.staticStatus === 'true';
                const registration = isStaticStatus
                    ? navigator.serviceWorker.register('./sw.js', { scope: './' })
                    : navigator.serviceWorker.register('/sw.js', { scope: '/' });
                registration.catch((err) => {
                    console.warn('[Newy PWA] Service Worker registration failed:', err);
                });
            });
        }
    }
    catch {
        // fail silently
    }
})();
