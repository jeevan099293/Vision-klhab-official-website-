// Global real-time notifications for new content uploads

let notificationSocket = null;
let notificationItems = [];
let unreadNotificationCount = 0;

(function initNotifications() {
    if (typeof io === 'undefined') {
        return; // Socket.IO client not loaded on this page
    }

    const bell = document.getElementById('notificationBell');
    const badge = document.getElementById('notificationBadge');
    const panel = document.getElementById('notificationPanel');
    const list = document.getElementById('notificationList');

    function renderNotificationList() {
        if (!list) return;
        if (!notificationItems.length) {
            list.innerHTML = '<p class="notification-empty">No notifications yet</p>';
            return;
        }

        list.innerHTML = notificationItems.map(item => {
            const time = item.time ? new Date(item.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
            return `
                <div class="notification-item">
                    <span>${item.message}</span>
                    <span class="notification-item-time">${time}</span>
                </div>
            `;
        }).join('');
    }

    function updateBadge() {
        if (!badge) return;
        if (unreadNotificationCount > 0) {
            badge.style.display = 'flex';
            badge.textContent = unreadNotificationCount > 9 ? '9+' : String(unreadNotificationCount);
        } else {
            badge.style.display = 'none';
        }
    }

    function togglePanel() {
        if (!panel) return;
        const isOpen = panel.style.display === 'block';
        panel.style.display = isOpen ? 'none' : 'block';
        if (!isOpen) {
            // Mark all as read when opening
            unreadNotificationCount = 0;
            updateBadge();
        }
    }

    if (bell) {
        bell.addEventListener('click', (e) => {
            e.stopPropagation();
            togglePanel();
        });
    }

    document.addEventListener('click', (e) => {
        if (!panel || panel.style.display !== 'block') return;
        if (e.target === panel || panel.contains(e.target)) return;
        panel.style.display = 'none';
    });

    try {
        notificationSocket = io();

        notificationSocket.on('connect', () => {
            // Broadcast-level only; no extra rooms
        });

        notificationSocket.on('content_uploaded', (data) => {
            const type = (data.type || '').toLowerCase();
            let label;

            if (type === 'note') {
                label = 'New resource uploaded';
            } else if (type === 'video') {
                label = 'New recorded class uploaded';
            } else {
                label = 'New content uploaded';
            }

            const title = data.title ? `: ${data.title}` : '';
            const uploader = data.uploaded_by ? ` by ${data.uploaded_by}` : '';
            const message = `${label}${title}${uploader}`;

            const item = {
                message,
                time: new Date().toISOString()
            };
            notificationItems.unshift(item);
            if (notificationItems.length > 20) {
                notificationItems.pop();
            }

            unreadNotificationCount += 1;
            updateBadge();
            renderNotificationList();

            showToastFn(message, 'info');
        });
    } catch (err) {
        console.error('Error initializing notifications socket:', err);
    }
})();

function showToastFn(message, type) {
    if (typeof showToast === 'function') {
        // Use global showToast if defined (home/admin/doubts pages)
        showToast(message, type);
        return;
    }

    // Lightweight fallback toast implementation for pages without main.js
    const toast = document.createElement('div');
    toast.className = `toast ${type || 'info'}`;

    const icon = type === 'success' ? '✓' : type === 'error' ? '✗' : 'ℹ';

    toast.innerHTML = `
        <span class="toast-icon">${icon}</span>
        <span>${message}</span>
        <span class="toast-close" onclick="this.parentElement.remove()">×</span>
    `;

    document.body.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 5000);
}
