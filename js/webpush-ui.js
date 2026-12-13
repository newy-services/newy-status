/**
 * Newy Common - Generic Web Push UI Controller
 * Synchronizes reactive badges and action buttons across Desktop Navbar and Mobile Bottom Bar.
 * Adheres strictly to Material 3 Expressive, solid flat colors, and built-in Bootstrap 5 classes.
 */
export const NAV_ELEMENT_IDS = Object.freeze({
    STATUS_BADGE: 'push-status-badge',
    STATUS_BADGE_MOBILE: 'push-status-badge-mobile',
    SUBSCRIBE_BTN: 'push-subscribe-btn',
    SUBSCRIBE_BTN_MOBILE: 'push-subscribe-btn-mobile',
    UNSUBSCRIBE_BTN: 'push-unsubscribe-btn',
    UNSUBSCRIBE_BTN_MOBILE: 'push-unsubscribe-btn-mobile',
    TEST_BTN: 'push-test-btn',
    TEST_BTN_MOBILE: 'push-test-btn-mobile',
    FEEDBACK: 'push-status-feedback'
});
export const UI_CLASSES = Object.freeze({
    BADGE_ACTIVE: 'badge bg-success-subtle text-success-emphasis rounded-pill px-3 py-1 fw-semibold',
    BADGE_INACTIVE: 'badge bg-secondary-subtle text-secondary-emphasis rounded-pill px-3 py-1 fw-semibold',
    BADGE_DENIED: 'badge bg-danger-subtle text-danger-emphasis rounded-pill px-3 py-1 fw-semibold',
    BADGE_ACTIVE_MOBILE: 'badge bg-success-subtle text-success-emphasis rounded-pill px-2 py-1 small fw-semibold',
    BADGE_INACTIVE_MOBILE: 'badge bg-secondary-subtle text-secondary-emphasis rounded-pill px-2 py-1 small fw-semibold',
    BADGE_DENIED_MOBILE: 'badge bg-danger-subtle text-danger-emphasis rounded-pill px-2 py-1 small fw-semibold'
});
export const UI_MESSAGES = Object.freeze({
    CHECKING: 'Checking...',
    BLOCKED: 'Blocked',
    SUBSCRIBED: 'Subscribed',
    NOT_SUBSCRIBED: 'Alerts'
});
export function setStatusMessage(msg, isError = false) {
    const feedbackEl = document.getElementById(NAV_ELEMENT_IDS.FEEDBACK);
    if (!feedbackEl)
        return;
    if (!msg) {
        feedbackEl.classList.add('d-none');
        feedbackEl.textContent = '';
    }
    else {
        feedbackEl.className = `alert alert-${isError ? 'danger' : 'success'} alert-dismissible fade show rounded-4 mb-3`;
        feedbackEl.innerHTML = `<span>${msg}</span><button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>`;
        feedbackEl.classList.remove('d-none');
    }
}
export function updateBannerUI({ isSubscribed, onSubscribe, onUnsubscribe, onSendTest }) {
    const isDenied = typeof Notification !== 'undefined' && Notification.permission === 'denied';
    // 1. Update Desktop Badges
    const badges = document.querySelectorAll(`#${NAV_ELEMENT_IDS.STATUS_BADGE}, [data-push="badge"]`);
    badges.forEach((b) => {
        b.classList.remove('d-none');
        if (isDenied) {
            b.className = UI_CLASSES.BADGE_DENIED;
            b.textContent = UI_MESSAGES.BLOCKED;
        }
        else if (isSubscribed) {
            b.className = UI_CLASSES.BADGE_ACTIVE;
            b.textContent = UI_MESSAGES.SUBSCRIBED;
        }
        else {
            b.className = UI_CLASSES.BADGE_INACTIVE;
            b.textContent = UI_MESSAGES.NOT_SUBSCRIBED;
        }
    });
    // 2. Update Mobile Badges
    const mobileBadges = document.querySelectorAll(`#${NAV_ELEMENT_IDS.STATUS_BADGE_MOBILE}, [data-push="badge-mobile"]`);
    mobileBadges.forEach((b) => {
        b.classList.remove('d-none');
        if (isDenied) {
            b.className = UI_CLASSES.BADGE_DENIED_MOBILE;
            b.textContent = UI_MESSAGES.BLOCKED;
        }
        else if (isSubscribed) {
            b.className = UI_CLASSES.BADGE_ACTIVE_MOBILE;
            b.textContent = UI_MESSAGES.SUBSCRIBED;
        }
        else {
            b.className = UI_CLASSES.BADGE_INACTIVE_MOBILE;
            b.textContent = UI_MESSAGES.NOT_SUBSCRIBED;
        }
    });
    // 3. Update Subscribe buttons (desktop & mobile)
    const subSelectors = `#${NAV_ELEMENT_IDS.SUBSCRIBE_BTN}, #${NAV_ELEMENT_IDS.SUBSCRIBE_BTN_MOBILE}, [data-push="subscribe"]`;
    const subButtons = document.querySelectorAll(subSelectors);
    subButtons.forEach((btn) => {
        if (isDenied || isSubscribed) {
            btn.classList.add('d-none');
        }
        else {
            btn.classList.remove('d-none');
            btn.disabled = false;
            btn.textContent = (btn.id.includes('mobile') || btn.dataset.push === 'subscribe-mobile') ? 'Subscribe' : 'Subscribe to Alerts';
            if (onSubscribe) {
                btn.onclick = onSubscribe;
            }
        }
    });
    // 4. Update Unsubscribe buttons (desktop & mobile)
    const unsubSelectors = `#${NAV_ELEMENT_IDS.UNSUBSCRIBE_BTN}, #${NAV_ELEMENT_IDS.UNSUBSCRIBE_BTN_MOBILE}, [data-push="unsubscribe"]`;
    const unsubButtons = document.querySelectorAll(unsubSelectors);
    unsubButtons.forEach((btn) => {
        if (!isDenied && isSubscribed) {
            btn.classList.remove('d-none');
            btn.disabled = false;
            btn.textContent = 'Unsubscribe';
            if (onUnsubscribe) {
                btn.onclick = onUnsubscribe;
            }
        }
        else {
            btn.classList.add('d-none');
        }
    });
    // 5. Update Test buttons (desktop & mobile)
    const testSelectors = `#${NAV_ELEMENT_IDS.TEST_BTN}, #${NAV_ELEMENT_IDS.TEST_BTN_MOBILE}, [data-push="test"]`;
    const testButtons = document.querySelectorAll(testSelectors);
    testButtons.forEach((btn) => {
        if (!isDenied && isSubscribed) {
            btn.classList.remove('d-none');
            btn.disabled = false;
            btn.textContent = (btn.id.includes('mobile') || btn.dataset.push === 'test-mobile') ? 'Test' : 'Test Alert';
            if (onSendTest) {
                btn.onclick = onSendTest;
            }
        }
        else {
            btn.classList.add('d-none');
        }
    });
}
