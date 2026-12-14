/**
 * Newy Common - Generic Real-Time SignalR Hub Client
 * Provides event-driven real-time push, topic subscriptions, and DOM synchronization across all Newy apps.
 */
import { getApiBaseUrl } from './config.js';
(function initNewyRealtime() {
    const HUB_URL = '/hub';
    function getSignalR() {
        if (typeof signalR !== 'undefined')
            return signalR;
        if (typeof window !== 'undefined' && window.signalR)
            return window.signalR;
        if (typeof globalThis !== 'undefined' && globalThis.signalR)
            return globalThis.signalR;
        return null;
    }
    let activeConnection = null;
    let isConnected = false;
    const listeners = new Map();
    function updateServiceRow(service) {
        if (!service || !service.name)
            return;
        const table = document.querySelector('#servicestatus-table') || document.querySelector('table');
        if (!table)
            return;
        const rows = table.querySelectorAll('tbody tr');
        for (const row of rows) {
            const cells = row.querySelectorAll('td');
            if (cells.length === 0)
                continue;
            const rowServiceName = (row.dataset.serviceName || cells[0]?.textContent || '').trim().toLowerCase();
            const targetName = (service.name || '').trim().toLowerCase();
            if (rowServiceName === targetName) {
                for (let i = 1; i < cells.length; i++) {
                    const cell = cells[i];
                    if (!cell)
                        continue;
                    const badge = cell.querySelector('span.badge, span[class*="pill"]');
                    if (badge) {
                        const statusLower = (service.status || '').toLowerCase();
                        const isHealthy = statusLower === 'healthy' || statusLower === 'active' || statusLower === 'success' || statusLower === 'pass';
                        const isDegraded = statusLower === 'degraded' || statusLower === 'warning' || statusLower === 'pending';
                        badge.className = isHealthy
                            ? 'badge bg-success-subtle text-success-emphasis rounded-pill px-3 py-1 fw-semibold'
                            : isDegraded
                                ? 'badge bg-warning-subtle text-warning-emphasis rounded-pill px-3 py-1 fw-semibold'
                                : 'badge bg-danger-subtle text-danger-emphasis rounded-pill px-3 py-1 fw-semibold';
                        badge.textContent = service.status ?? '';
                    }
                    // Update timestamp cell if present
                    const ts = service.updatedAt ?? service.lastExecuted;
                    if ((cell.textContent ?? '').includes('UTC') && ts) {
                        const d = new Date(ts);
                        if (!isNaN(d.getTime())) {
                            cell.textContent = d.toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
                        }
                    }
                }
                // Subtle highlight animation
                row.classList.add('table-active');
                setTimeout(() => row.classList.remove('table-active'), 1200);
            }
        }
    }
    async function startSignalRConnection() {
        const sr = getSignalR();
        if (!sr) {
            setTimeout(() => { void startSignalRConnection(); }, 100);
            return;
        }
        const baseUrl = await getApiBaseUrl();
        const hubUrl = baseUrl ? `${baseUrl}${HUB_URL}` : HUB_URL;
        const hubBuilder = new sr.HubConnectionBuilder();
        const configuredBuilder = baseUrl
            ? hubBuilder.withUrl(hubUrl, { withCredentials: false })
            : hubBuilder.withUrl(hubUrl);
        const connection = configuredBuilder
            .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
            .configureLogging(sr.LogLevel.Information)
            .build();
        // Built-in status handler for status table views
        connection.on('StatusUpdated', (statuses) => {
            if (Array.isArray(statuses)) {
                statuses.forEach(updateServiceRow);
            }
            window.dispatchEvent(new CustomEvent('newy:realtime:status', { detail: statuses }));
        });
        // Generic event dispatcher
        const registerGenericListener = (eventName) => {
            connection.on(eventName, (data) => {
                const callbacks = listeners.get(eventName) || [];
                callbacks.forEach((cb) => {
                    try {
                        cb(data);
                    }
                    catch (e) {
                        console.error('[Newy Realtime] Callback error:', e);
                    }
                });
                window.dispatchEvent(new CustomEvent('newy:realtime:' + eventName, { detail: data }));
            });
        };
        // Re-attach any registered listeners
        listeners.forEach((_, eventName) => registerGenericListener(eventName));
        connection.onclose(() => {
            isConnected = false;
        });
        connection.onreconnecting(() => {
            isConnected = false;
        });
        connection.onreconnected(() => {
            isConnected = true;
        });
        connection.start()
            .then(() => {
            isConnected = true;
            activeConnection = connection;
            console.info('[Newy Realtime] Connected to SignalR Hub at', hubUrl);
        })
            .catch((err) => {
            console.warn('[Newy Realtime] SignalR Hub connection failed at', hubUrl, err);
        });
        // Global NewyRealtime API
        window.NewyRealtime = Object.freeze({
            getConnection: () => activeConnection,
            isConnected: () => isConnected,
            on: (eventName, callback) => {
                if (!listeners.has(eventName)) {
                    listeners.set(eventName, []);
                    if (activeConnection) {
                        registerGenericListener(eventName);
                    }
                }
                listeners.get(eventName)?.push(callback);
            },
            off: (eventName, callback) => {
                const list = listeners.get(eventName);
                if (list) {
                    const index = list.indexOf(callback);
                    if (index >= 0)
                        list.splice(index, 1);
                }
            },
            invoke: async (methodName, ...args) => {
                if (!activeConnection)
                    throw new Error('Realtime connection is not established.');
                return await activeConnection.invoke(methodName, ...args);
            },
            send: async (methodName, ...args) => {
                if (!activeConnection)
                    throw new Error('Realtime connection is not established.');
                return await activeConnection.send(methodName, ...args);
            },
            joinTopic: async (topic) => {
                if (!activeConnection)
                    throw new Error('Realtime connection is not established.');
                return await activeConnection.invoke('JoinTopic', topic);
            },
            leaveTopic: async (topic) => {
                if (!activeConnection)
                    throw new Error('Realtime connection is not established.');
                return await activeConnection.invoke('LeaveTopic', topic);
            }
        });
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => { void startSignalRConnection(); });
    }
    else {
        void startSignalRConnection();
    }
})();
