/**
 * Newy Common - Generic Web Push API Service
 * Handles VAPID key exchange, subscription lifecycle, and server synchronization across all Newy applications.
 * Direct shared endpoints: /api/push/*
 */
import { getApiBaseUrl } from './config.js';
export const PUSH_ENDPOINTS = Object.freeze({
    PUBLIC_KEY: '/api/push/public-key',
    SUBSCRIBE: '/api/push/subscribe',
    UNSUBSCRIBE: '/api/push/unsubscribe',
    TEST: '/api/push/test',
    COUNT: '/api/push/subscriptions/count'
});
export const HTTP_HEADERS = Object.freeze({
    CONTENT_TYPE_JSON: Object.freeze({ 'Content-Type': 'application/json' })
});
async function resolvePushUrl(path) {
    const baseUrl = await getApiBaseUrl();
    return baseUrl ? `${baseUrl}${path}` : path;
}
export function urlB64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding)
        .replace(/-/g, '+')
        .replace(/_/g, '/');
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}
export async function checkSubscription(swRegistration) {
    if (!swRegistration) {
        if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
            try {
                swRegistration = await navigator.serviceWorker.getRegistration();
            }
            catch {
                // ignore lookup failures
            }
        }
    }
    if (!swRegistration || !swRegistration.pushManager) {
        return { isSubscribed: false, currentSubscription: null };
    }
    try {
        const subscription = await swRegistration.pushManager.getSubscription();
        return {
            isSubscribed: !!subscription,
            currentSubscription: subscription
        };
    }
    catch (err) {
        console.warn('[Newy WebPush] Failed to inspect existing subscription:', err);
        return { isSubscribed: false, currentSubscription: null };
    }
}
export async function subscribeToPush(swRegistration) {
    if (!('Notification' in window)) {
        throw new Error('Notifications are not supported by this browser.');
    }
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
        throw new Error('Notification permission was not granted.');
    }
    if (!swRegistration || !swRegistration.pushManager) {
        throw new Error('Service Worker registration or PushManager is unavailable.');
    }
    const keyResp = await fetch(await resolvePushUrl(PUSH_ENDPOINTS.PUBLIC_KEY));
    if (!keyResp.ok) {
        throw new Error(`Failed to retrieve VAPID public key (HTTP ${keyResp.status}).`);
    }
    const keyData = (await keyResp.json());
    const rawPublicKey = (keyData.publicKey || keyData.PublicKey || '').trim();
    if (!rawPublicKey) {
        throw new Error('VAPID public key returned from server is empty.');
    }
    const applicationServerKey = urlB64ToUint8Array(rawPublicKey);
    const subscription = await swRegistration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey
    });
    const subResp = await fetch(await resolvePushUrl(PUSH_ENDPOINTS.SUBSCRIBE), {
        method: 'POST',
        headers: HTTP_HEADERS.CONTENT_TYPE_JSON,
        body: JSON.stringify(subscription.toJSON())
    });
    if (!subResp.ok) {
        throw new Error(`Server rejected push subscription registration (HTTP ${subResp.status}).`);
    }
    return subscription;
}
export async function unsubscribeFromPush(currentSubscription) {
    if (currentSubscription) {
        try {
            await fetch(await resolvePushUrl(PUSH_ENDPOINTS.UNSUBSCRIBE), {
                method: 'POST',
                headers: HTTP_HEADERS.CONTENT_TYPE_JSON,
                body: JSON.stringify(currentSubscription.toJSON())
            });
        }
        catch (err) {
            console.warn('[Newy WebPush] Server unsubscribe notification deferred:', err);
        }
        try {
            await currentSubscription.unsubscribe();
        }
        catch (err) {
            console.warn('[Newy WebPush] Local unsubscribe error:', err);
        }
    }
}
export async function sendPushTest(currentSubscription) {
    if (!currentSubscription) {
        throw new Error('No active push subscription found to test.');
    }
    const testResp = await fetch(await resolvePushUrl(PUSH_ENDPOINTS.TEST), {
        method: 'POST',
        headers: HTTP_HEADERS.CONTENT_TYPE_JSON,
        body: JSON.stringify(currentSubscription.toJSON())
    });
    if (!testResp.ok) {
        const errorData = (await testResp.json().catch(() => ({})));
        const err = new Error(errorData.detail || errorData.message || `Test notification failed (HTTP ${testResp.status}).`);
        if (testResp.status === 410 || testResp.status === 404) {
            err.isStaleSubscription = true;
        }
        throw err;
    }
    return (await testResp.json().catch(() => ({ success: true })));
}
