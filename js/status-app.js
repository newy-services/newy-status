/**
 * Newy Common - Static Status Dashboard Controller
 * Queries /api/status (falling back to /api/alive and /api/health) against the configured Gateway API
 * and renders into #servicestatus-table matching _EntityTable.cshtml semantics.
 */
import { getApiBaseUrl } from './config.js';
function formatUtcTimestamp(value) {
    if (!value) {
        return new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
    }
    const dt = new Date(value);
    return isNaN(dt.getTime())
        ? value
        : dt.toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
}
function resolveBadgeClass(statusStr) {
    const lower = (statusStr ?? '').toLowerCase();
    if (lower === 'healthy' || lower === 'active' || lower === 'success' || lower === 'pass') {
        return 'badge bg-success-subtle text-success-emphasis';
    }
    if (lower === 'degraded' || lower === 'warning' || lower === 'pending') {
        return 'badge bg-warning-subtle text-warning-emphasis';
    }
    return 'badge bg-danger-subtle text-danger-emphasis';
}
function toAbsoluteUrl(baseUrl, urlStr) {
    if (!urlStr) {
        return '';
    }
    if (urlStr.startsWith('/') && !urlStr.startsWith('//')) {
        return baseUrl ? `${baseUrl}${urlStr}` : urlStr;
    }
    try {
        const parsed = new URL(urlStr);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            return parsed.href;
        }
    }
    catch {
        // invalid URL
    }
    return '';
}
function renderRows(items, baseUrl) {
    const tbody = document.querySelector('#servicestatus-table tbody');
    if (!tbody) {
        return;
    }
    tbody.innerHTML = '';
    for (const item of items) {
        const tr = document.createElement('tr');
        tr.dataset.serviceName = item.name ?? '';
        const tdName = document.createElement('td');
        tdName.className = 'px-3 px-sm-4 py-3 text-body';
        tdName.textContent = item.name ?? 'Unknown Service';
        const tdStatus = document.createElement('td');
        tdStatus.className = 'px-3 px-sm-4 py-3 text-body';
        const badge = document.createElement('span');
        badge.className = resolveBadgeClass(item.status);
        badge.textContent = item.status ?? 'Unknown';
        tdStatus.appendChild(badge);
        const tdUrl = document.createElement('td');
        tdUrl.className = 'px-3 px-sm-4 py-3 text-body';
        const safeUrl = toAbsoluteUrl(baseUrl, item.url);
        if (safeUrl && item.url) {
            const link = document.createElement('a');
            link.href = safeUrl;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.className = 'link-primary link-offset-2 link-underline-opacity-25 link-underline-opacity-100-hover text-nowrap';
            link.textContent = item.url;
            tdUrl.appendChild(link);
        }
        else if (item.url) {
            tdUrl.textContent = item.url;
        }
        const tdTime = document.createElement('td');
        tdTime.className = 'px-3 px-sm-4 py-3 text-body';
        tdTime.textContent = formatUtcTimestamp(item.lastExecuted ?? item.updatedAt);
        tr.append(tdName, tdStatus, tdUrl, tdTime);
        tbody.appendChild(tr);
    }
    if (typeof window.jQuery === 'function') {
        const table = window.jQuery('#servicestatus-table');
        if (table.length > 0 && typeof table.bootstrapTable === 'function') {
            table.bootstrapTable('resetView');
        }
    }
    window.dispatchEvent(new Event('resize'));
}
async function probeEndpoint(url, allowOpaque = false) {
    try {
        const res = await fetch(url, {
            cache: 'no-store',
            mode: allowOpaque ? 'no-cors' : 'cors'
        });
        if (allowOpaque && res.type === 'opaque') {
            return 'Healthy';
        }
        return res.ok ? 'Healthy' : 'Unhealthy';
    }
    catch {
        return 'Unhealthy';
    }
}
export async function refreshStatuses() {
    const refreshBtn = document.getElementById('status-refresh-btn');
    const feedback = document.getElementById('push-status-feedback');
    if (refreshBtn) {
        refreshBtn.setAttribute('disabled', 'disabled');
    }
    try {
        const baseUrl = await getApiBaseUrl();
        const statusUrl = baseUrl ? `${baseUrl}/api/status` : '/api/status';
        let items = null;
        try {
            const res = await fetch(statusUrl, { cache: 'no-store' });
            if (res.ok) {
                items = (await res.json());
            }
        }
        catch {
            items = null;
        }
        if (!Array.isArray(items) || items.length === 0) {
            const [appAlive, apiAlive, apiHealth] = await Promise.all([
                probeEndpoint(baseUrl ? `${baseUrl}/` : '/', Boolean(baseUrl)),
                probeEndpoint(baseUrl ? `${baseUrl}/api/alive` : '/api/alive'),
                probeEndpoint(baseUrl ? `${baseUrl}/api/health` : '/api/health')
            ]);
            const apiStatus = apiAlive === 'Healthy' && apiHealth === 'Healthy'
                ? 'Healthy'
                : apiAlive === 'Healthy'
                    ? 'Degraded'
                    : 'Unhealthy';
            const nowIso = new Date().toISOString();
            items = [
                { name: 'Newy App', status: appAlive, url: '/', lastExecuted: nowIso },
                { name: 'Newy API', status: apiStatus, url: '/api/swagger/index.html', lastExecuted: nowIso }
            ];
        }
        renderRows(items, baseUrl);
        if (feedback && !baseUrl) {
            feedback.className = 'alert alert-warning rounded-4 mb-3';
            feedback.textContent = 'Gateway URL (apiBaseUrl) is not configured in config.json.';
        }
    }
    finally {
        if (refreshBtn) {
            refreshBtn.removeAttribute('disabled');
        }
    }
}
function initStatusApp() {
    const refreshBtn = document.getElementById('status-refresh-btn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => {
            void refreshStatuses();
        });
    }
    window.addEventListener('newy:realtime:status', (evt) => {
        const detail = evt.detail;
        if (Array.isArray(detail) && detail.length > 0) {
            void getApiBaseUrl().then((baseUrl) => renderRows(detail, baseUrl));
        }
    });
    void refreshStatuses();
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStatusApp);
}
else {
    initStatusApp();
}
