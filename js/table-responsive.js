"use strict";
// Switches Bootstrap Tables to built-in Card View on narrow screens or whenever horizontal overflow would occur.
(function () {
    'use strict';
    const syncTableView = (table, minWidths) => {
        const $ = window.jQuery;
        if (!$)
            return;
        const $table = $(table);
        if (!$table.data('bootstrap.table') || typeof $table.bootstrapTable !== 'function')
            return;
        const body = table.closest('.fixed-table-body');
        if (!body || body.clientWidth <= 0)
            return;
        const minWidth = Number.parseInt(table.getAttribute('data-min-width') ?? '768', 10) || 768;
        const isCardView = Boolean($table.bootstrapTable('getOptions').cardView);
        if (window.innerWidth <= minWidth) {
            if (!isCardView)
                $table.bootstrapTable('toggleView');
            return;
        }
        if (isCardView) {
            const required = minWidths.get(table) ?? 0;
            if (body.clientWidth < required + 16)
                return;
            $table.bootstrapTable('toggleView');
        }
        const contentWidth = Math.max(table.scrollWidth, body.scrollWidth);
        if (contentWidth > body.clientWidth) {
            minWidths.set(table, contentWidth);
            $table.bootstrapTable('toggleView');
        }
        else {
            minWidths.delete(table);
        }
    };
    const init = () => {
        const tables = document.querySelectorAll('table[data-overflow-card-view="true"]');
        if (!tables.length)
            return;
        const minWidths = new WeakMap();
        const syncAll = () => tables.forEach((t) => syncTableView(t, minWidths));
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(syncAll) : null;
        tables.forEach((t) => {
            const container = t.closest('.m3-table-container') ?? t.parentElement;
            if (container)
                observer?.observe(container);
        });
        window.addEventListener('resize', syncAll, { passive: true });
        document.fonts?.ready.then(syncAll).catch(() => { });
        syncAll();
    };
    if (window.jQuery)
        window.jQuery(init);
})();
