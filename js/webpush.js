/**
 * Newy Common - Generic Web Push Notification Orchestrator
 * Coordinates service worker registration, push subscription lifecycle, and UI synchronization for all Newy apps.
 */
import { checkSubscription, subscribeToPush, unsubscribeFromPush, sendPushTest } from './webpush-api.js';
import { NAV_ELEMENT_IDS, setStatusMessage, updateBannerUI } from './webpush-ui.js';
const isStaticStatus = typeof document !== 'undefined' && document.documentElement.dataset.staticStatus === 'true';
const PUSH_CONFIG = Object.freeze({
    SW_PATH: isStaticStatus ? './sw.js' : '/sw.js',
    SW_SCOPE: isStaticStatus ? './' : '/'
});
const PUSH_UI_MESSAGES = Object.freeze({
    SUBSCRIBING: 'Subscribing...',
    UNSUBSCRIBING: 'Unsubscribing...',
    SENDING: 'Sending...',
    SEND_TEST: 'Test Alert',
    SUBSCRIBE_SUCCESS: 'Successfully subscribed to push notifications!',
    UNSUBSCRIBE_SUCCESS: 'You have unsubscribed from push notifications.',
    TEST_SENT_SUCCESS: 'Test alert sent! Check your system notification tray.'
});
function getErrorMessage(err) {
    return err instanceof Error ? err.message : String(err);
}
(function initPushModule() {
    // Purge any stale legacy PWA caches
    if (typeof caches !== 'undefined') {
        caches.keys().then((keys) => {
            keys.forEach((k) => {
                if (k === 'newy-status-pwa-cache-v1' || k === 'newy-pwa-cache-v1') {
                    void caches.delete(k);
                }
            });
        }).catch(() => { });
    }
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        updateBannerUI({ isSubscribed: false });
        return;
    }
    let swRegistration = null;
    let currentSubscription = null;
    let isSubscribed = false;
    async function getRegistration() {
        if (swRegistration && swRegistration.pushManager) {
            return swRegistration;
        }
        try {
            const existing = await navigator.serviceWorker.getRegistration(PUSH_CONFIG.SW_SCOPE)
                || await navigator.serviceWorker.getRegistration();
            if (existing && existing.active) {
                swRegistration = existing;
                return existing;
            }
        }
        catch {
            // ignore registration lookup failures
        }
        if (navigator.serviceWorker.controller) {
            try {
                swRegistration = await navigator.serviceWorker.ready;
                if (swRegistration)
                    return swRegistration;
            }
            catch {
                // ignore ready lookup failures
            }
        }
        try {
            swRegistration = await navigator.serviceWorker.register(PUSH_CONFIG.SW_PATH, { scope: PUSH_CONFIG.SW_SCOPE });
            return swRegistration;
        }
        catch (err) {
            console.error('[Newy WebPush] Service worker registration failed:', err);
            return null;
        }
    }
    function refreshUI() {
        updateBannerUI({
            isSubscribed,
            onSubscribe: handleSubscribe,
            onUnsubscribe: handleUnsubscribe,
            onSendTest: handleSendTest
        });
    }
    async function syncSubscription() {
        try {
            const reg = await getRegistration();
            const result = await checkSubscription(reg);
            currentSubscription = result.currentSubscription;
            isSubscribed = result.isSubscribed;
        }
        catch (err) {
            console.warn('[Newy WebPush] Check subscription deferred:', err);
        }
        finally {
            refreshUI();
        }
    }
    async function handleSubscribe() {
        setStatusMessage('');
        const subSelectors = `#${NAV_ELEMENT_IDS.SUBSCRIBE_BTN}, #${NAV_ELEMENT_IDS.SUBSCRIBE_BTN_MOBILE}, [data-push="subscribe"]`;
        const subButtons = document.querySelectorAll(subSelectors);
        subButtons.forEach((b) => {
            b.disabled = true;
            b.textContent = PUSH_UI_MESSAGES.SUBSCRIBING;
        });
        try {
            const reg = await getRegistration();
            if (!reg || !reg.pushManager) {
                throw new Error('Service Worker is not ready or Push Notifications are unsupported in this browser.');
            }
            const subscription = await subscribeToPush(reg);
            currentSubscription = subscription;
            isSubscribed = true;
            refreshUI();
            setStatusMessage(PUSH_UI_MESSAGES.SUBSCRIBE_SUCCESS);
        }
        catch (err) {
            console.error('[Newy WebPush] Subscription failed:', err);
            setStatusMessage('Failed to subscribe: ' + getErrorMessage(err), true);
            refreshUI();
        }
    }
    async function handleUnsubscribe() {
        setStatusMessage('');
        const unsubSelectors = `#${NAV_ELEMENT_IDS.UNSUBSCRIBE_BTN}, #${NAV_ELEMENT_IDS.UNSUBSCRIBE_BTN_MOBILE}, [data-push="unsubscribe"]`;
        const unsubButtons = document.querySelectorAll(unsubSelectors);
        unsubButtons.forEach((b) => {
            b.disabled = true;
            b.textContent = PUSH_UI_MESSAGES.UNSUBSCRIBING;
        });
        try {
            await unsubscribeFromPush(currentSubscription);
            currentSubscription = null;
            isSubscribed = false;
            refreshUI();
            setStatusMessage(PUSH_UI_MESSAGES.UNSUBSCRIBE_SUCCESS);
        }
        catch (err) {
            console.error('[Newy WebPush] Unsubscribe failed:', err);
            setStatusMessage('Failed to unsubscribe: ' + getErrorMessage(err), true);
            refreshUI();
        }
    }
    async function handleSendTest() {
        setStatusMessage('');
        const testSelectors = `#${NAV_ELEMENT_IDS.TEST_BTN}, #${NAV_ELEMENT_IDS.TEST_BTN_MOBILE}, [data-push="test"]`;
        const testButtons = document.querySelectorAll(testSelectors);
        testButtons.forEach((b) => {
            b.disabled = true;
            b.textContent = PUSH_UI_MESSAGES.SENDING;
        });
        try {
            await sendPushTest(currentSubscription);
            setStatusMessage(PUSH_UI_MESSAGES.TEST_SENT_SUCCESS);
        }
        catch (err) {
            console.error('[Newy WebPush] Test notification failed:', err);
            if (err?.isStaleSubscription) {
                console.warn('[Newy WebPush] Stale subscription detected. Refreshing subscription...');
                await handleSubscribe();
                return;
            }
            setStatusMessage('Failed to send test alert: ' + getErrorMessage(err), true);
        }
        finally {
            refreshUI();
        }
    }
    // Export global helper
    window.NewyWebPush = Object.freeze({
        getRegistration,
        subscribe: handleSubscribe,
        unsubscribe: handleUnsubscribe,
        sendTest: handleSendTest,
        refreshUI,
        isSubscribed: () => isSubscribed
    });
    // Immediately render UI state
    refreshUI();
    // Initialize registration and subscription check
    getRegistration()
        .then(() => syncSubscription())
        .catch((err) => {
        console.warn('[Newy WebPush] Initial registration deferred:', err);
        refreshUI();
    });
})();
