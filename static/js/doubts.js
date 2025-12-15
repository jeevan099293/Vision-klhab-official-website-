// Student Doubt Messaging - frontend logic

let doubtSocket = null;

document.addEventListener('DOMContentLoaded', () => {
    initializeDoubtsPage();
});

async function initializeDoubtsPage() {
    try {
        const res = await fetch('/api/current-user');
        const data = await res.json();

        if (!data || !data.user_id) {
            window.location.href = '/login';
            return;
        }

        setupDoubtForm();
        await loadMyDoubts();
        setupDoubtSocket();
    } catch (err) {
        console.error('Error initializing doubts page:', err);
    }
}

function setupDoubtForm() {
    const form = document.getElementById('doubtForm');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const formData = new FormData();
        formData.append('recipient', document.getElementById('recipient').value);
        formData.append('category', document.getElementById('category').value);
        formData.append('subject', document.getElementById('subject').value.trim());
        formData.append('message', document.getElementById('doubtMessage').value.trim());

        const attachment = document.getElementById('attachment').files[0];
        if (attachment) {
            formData.append('attachment', attachment);
        }

        try {
            const response = await fetch('/api/doubts', {
                method: 'POST',
                body: formData
            });

            if (response.ok) {
                showToast('Doubt submitted successfully', 'success');
                form.reset();
                await loadMyDoubts();
            } else {
                const err = await response.json().catch(() => ({}));
                showToast(err.error || 'Failed to submit doubt', 'error');
            }
        } catch (error) {
            console.error('Error submitting doubt:', error);
            showToast('Failed to submit doubt', 'error');
        }
    });
}

async function loadMyDoubts() {
    try {
        const res = await fetch('/api/doubts/my');
        if (!res.ok) {
            return;
        }
        const doubts = await res.json();
        renderMyDoubts(doubts);
    } catch (err) {
        console.error('Error loading doubts:', err);
    }
}

function renderMyDoubts(doubts) {
    const container = document.getElementById('myDoubtsList');
    if (!container) return;

    if (!doubts || doubts.length === 0) {
        container.innerHTML = '<p style="text-align:center; color:#9CA3AF;">No doubts submitted yet.</p>';
        return;
    }

    container.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Category</th>
                    <th>Title</th>
                    <th>Status</th>
                    <th>Sent To</th>
                    <th>Created</th>
                    <th>Replies</th>
                    <th>Attachment</th>
                </tr>
            </thead>
            <tbody>
                ${doubts.map(d => renderMyDoubtRow(d)).join('')}
            </tbody>
        </table>
    `;
}

function renderMyDoubtRow(d) {
    const statusClass = (d.status || 'Pending').toLowerCase().replace(/\s+/g, '-');
    const recipientLabel = d.recipient === 'founder' ? 'Founder' : d.recipient === 'both' ? 'Admin & Founder' : 'Admin';
    const created = d.created_at ? new Date(d.created_at).toLocaleString() : '';
    const title = d.subject || '-';

    const replies = (d.replies || []).map(r => `
        <div class="doubt-reply">
            <div class="doubt-reply-header">
                <span class="doubt-reply-sender">${escapeHtml(r.sender_name || r.sender_role || 'Staff')}</span>
                <span class="doubt-reply-meta">${r.created_at ? new Date(r.created_at).toLocaleString() : ''}</span>
            </div>
            <div class="doubt-reply-body">${escapeHtml(r.message || '')}</div>
        </div>
    `).join('');

    const attachmentCell = d.attachment_url
        ? `<a href="${d.attachment_url}" target="_blank">View</a>`
        : '-';

    return `
        <tr>
            <td>${escapeHtml(d.category || '')}</td>
            <td>${escapeHtml(title)}</td>
            <td><span class="doubt-status-badge ${statusClass}">${escapeHtml(d.status || 'Pending')}</span></td>
            <td>${recipientLabel}</td>
            <td>${created}</td>
            <td>${replies || '<span style="color:#9CA3AF;">No replies yet</span>'}</td>
            <td>${attachmentCell}</td>
        </tr>
    `;
}

function setupDoubtSocket() {
    try {
        doubtSocket = io();
        doubtSocket.on('connect', () => {
            doubtSocket.emit('join_user', {});
        });

        doubtSocket.on('doubt_reply', (doubt) => {
            showToast('New reply from staff for your doubt', 'success');
            loadMyDoubts();
        });

        doubtSocket.on('doubt_updated', (doubt) => {
            // Status change notification
            showToast(`Your doubt status is now: ${doubt.status}`, 'info');
            loadMyDoubts();
        });
    } catch (err) {
        console.error('Error setting up doubt socket:', err);
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    return div.innerHTML;
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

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
