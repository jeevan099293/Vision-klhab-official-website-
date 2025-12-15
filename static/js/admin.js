// Admin Dashboard JavaScript

let adminSocket = null;

document.addEventListener('DOMContentLoaded', () => {
    checkAdminAccess();
    loadAdminStats();
    loadAnnouncements();
    setupEventListeners();
    setupDoubtSocket();
    loadDoubts();
});

function setupEventListeners() {
    const createAnnouncementBtn = document.getElementById('createAnnouncementBtn');
    const announcementModal = document.getElementById('announcementModal');
    const closeBtn = announcementModal.querySelector('.close');
    const announcementForm = document.getElementById('announcementForm');

    createAnnouncementBtn.addEventListener('click', () => {
        announcementModal.style.display = 'block';
    });

    closeBtn.addEventListener('click', () => {
        announcementModal.style.display = 'none';
    });

    announcementForm.addEventListener('submit', handleCreateAnnouncement);

    // Tab switching
    const tabBtns = document.querySelectorAll('.admin-tabs .tab-btn');
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.dataset.tab;
            switchTab(tabName);
        });
    });

    // Logout
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }

    const statusFilter = document.getElementById('doubtStatusFilter');
    if (statusFilter) {
        statusFilter.addEventListener('change', loadDoubts);
    }
}

async function setupDoubtSocket() {
    try {
        const res = await fetch('/api/current-user');
        const data = await res.json();

        if (!data || (!data.is_admin && !data.is_founder)) {
            return;
        }

        adminSocket = io();

        adminSocket.on('connect', () => {
            if (data.is_admin) {
                adminSocket.emit('join_admin', { username: data.username || 'Admin' });
            }
            if (data.is_founder) {
                adminSocket.emit('join_founder', { username: data.username || 'Founder' });
            }
        });

        adminSocket.on('new_doubt', (doubt) => {
            const from = doubt.student_name || 'Student';
            const category = doubt.category || 'General';
            showToast(`New doubt from ${from} (${category})`, 'info');
            loadDoubts();
        });

        adminSocket.on('doubt_updated', () => {
            // Refresh list when any doubt is updated
            loadDoubts();
        });
    } catch (err) {
        console.error('Error setting up admin doubt socket:', err);
    }
}

async function checkAdminAccess() {
    try {
        const response = await fetch('/api/current-user');
        const data = await response.json();
        
        if (!data.user || !data.is_admin) {
            window.location.href = '/';
        }
    } catch (error) {
        console.error('Error checking admin access:', error);
        window.location.href = '/';
    }
}

async function loadAdminStats() {
    try {
        const response = await fetch('/api/admin/stats');
        const stats = await response.json();

        document.getElementById('totalUsers').textContent = stats.users;
        document.getElementById('totalNotes').textContent = stats.notes;
        document.getElementById('totalVideos').textContent = stats.videos;
        document.getElementById('totalComments').textContent = stats.comments;

        // Load recent users
        displayRecentUsers(stats.recent_users);
        
        // Load recent content
        displayRecentNotes(stats.recent_notes);
        displayRecentVideos(stats.recent_videos);
    } catch (error) {
        console.error('Error loading admin stats:', error);
    }
}

function displayRecentUsers(users) {
    const container = document.getElementById('recentUsers');
    
    if (users.length === 0) {
        container.innerHTML = '<p>No users yet</p>';
        return;
    }

    container.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Joined Date</th>
                    <th>Admin</th>
                </tr>
            </thead>
            <tbody>
                ${users.map(user => `
                    <tr>
                        <td>${escapeHtml(user.username)}</td>
                        <td>${escapeHtml(user.email)}</td>
                        <td>${formatDate(user.created_at)}</td>
                        <td>${user.is_admin ? '✓' : '✗'}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

function displayRecentNotes(notes) {
    const container = document.getElementById('recentNotes');
    
    if (notes.length === 0) {
        container.innerHTML = '<p>No notes yet</p>';
        return;
    }

    container.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Title</th>
                    <th>Category</th>
                    <th>Uploaded By</th>
                    <th>Date</th>
                </tr>
            </thead>
            <tbody>
                ${notes.map(note => `
                    <tr>
                        <td>${escapeHtml(note.title)}</td>
                        <td>${escapeHtml(note.category)}</td>
                        <td>${escapeHtml(note.uploader_name || 'Anonymous')}</td>
                        <td>${formatDate(note.upload_date)}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

function displayRecentVideos(videos) {
    const container = document.getElementById('recentVideos');
    
    if (videos.length === 0) {
        container.innerHTML = '<p>No videos yet</p>';
        return;
    }

    container.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Title</th>
                    <th>Subject</th>
                    <th>Uploaded By</th>
                    <th>Date</th>
                </tr>
            </thead>
            <tbody>
                ${videos.map(video => `
                    <tr>
                        <td>${escapeHtml(video.title)}</td>
                        <td>${escapeHtml(video.subject)}</td>
                        <td>${escapeHtml(video.uploader_name || 'Anonymous')}</td>
                        <td>${formatDate(video.upload_date)}</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
}

async function loadAnnouncements() {
    try {
        const response = await fetch('/api/announcements');
        const announcements = await response.json();

        const container = document.getElementById('announcementsList');
        
        if (announcements.length === 0) {
            container.innerHTML = '<p style="text-align: center; color: #6B7280;">No announcements</p>';
            return;
        }

        container.innerHTML = announcements.map(ann => `
            <div class="announcement-item ${ann.type}">
                <div class="announcement-content">
                    <h4>${escapeHtml(ann.title)}</h4>
                    <p>${escapeHtml(ann.message)}</p>
                    <div class="announcement-meta">
                        Posted by ${escapeHtml(ann.created_by)} on ${formatDate(ann.created_at)}
                    </div>
                </div>
                <button class="btn btn-secondary" onclick="deleteAnnouncement('${ann._id}')">Delete</button>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading announcements:', error);
    }
}

async function loadDoubts() {
    try {
        const filter = document.getElementById('doubtStatusFilter');
        const status = filter ? filter.value : 'all';
        const query = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
        const res = await fetch(`/api/doubts${query}`);
        if (!res.ok) {
            return;
        }
        const doubts = await res.json();
        renderDoubts(doubts);
    } catch (err) {
        console.error('Error loading doubts:', err);
    }
}

function renderDoubts(doubts) {
    const container = document.getElementById('doubtsList');
    if (!container) return;

    if (!doubts || doubts.length === 0) {
        container.innerHTML = '<p style="text-align:center; color:#6B7280;">No doubts yet</p>';
        return;
    }

    container.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Student</th>
                    <th>Category</th>
                    <th>Title</th>
                    <th>Status</th>
                    <th>Recipient</th>
                    <th>Created</th>
                    <th>Actions</th>
                </tr>
            </thead>
            <tbody>
                ${doubts.map(d => renderDoubtRow(d)).join('')}
            </tbody>
        </table>
    `;
}

function renderDoubtRow(d) {
    const status = d.status || 'Pending';
    const statusClass = status.toLowerCase().replace(/\s+/g, '-');
    const recipientLabel = d.recipient === 'founder' ? 'Founder' : d.recipient === 'both' ? 'Admin & Founder' : 'Admin';
    const created = d.created_at ? new Date(d.created_at).toLocaleString() : '';
    const title = d.subject || '';

    return `
        <tr>
            <td>${escapeHtml(d.student_name || 'Student')}</td>
            <td>${escapeHtml(d.category || '')}</td>
            <td>${escapeHtml(title)}</td>
            <td>
                <span class="doubt-status-badge ${statusClass}">${escapeHtml(status)}</span>
                <select class="doubt-status-select" onchange="updateDoubtStatus('${d._id}', this.value)">
                    <option value="Pending" ${status === 'Pending' ? 'selected' : ''}>Pending</option>
                    <option value="In Progress" ${status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                    <option value="Resolved" ${status === 'Resolved' ? 'selected' : ''}>Resolved</option>
                </select>
            </td>
            <td>${recipientLabel}</td>
            <td>${created}</td>
            <td>
                <button class="btn btn-secondary" onclick="replyToDoubt('${d._id}')">Reply</button>
                ${d.attachment_url ? `<a href="${d.attachment_url}" target="_blank" class="btn btn-link">View File</a>` : ''}
            </td>
        </tr>
    `;
}

async function updateDoubtStatus(id, status) {
    try {
        const res = await fetch(`/api/doubts/${id}/status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status })
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            showToast(err.error || 'Failed to update status', 'error');
        } else {
            showToast('Status updated', 'success');
        }
    } catch (err) {
        console.error('Error updating doubt status:', err);
        showToast('Failed to update status', 'error');
    }
}

async function replyToDoubt(id) {
    const message = prompt('Enter your reply to this doubt:');
    if (!message) return;

    try {
        const res = await fetch(`/api/doubts/${id}/reply`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message })
        });

        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            showToast(err.error || 'Failed to send reply', 'error');
        } else {
            showToast('Reply sent successfully', 'success');
            loadDoubts();
        }
    } catch (err) {
        console.error('Error sending reply:', err);
        showToast('Failed to send reply', 'error');
    }
}

async function handleCreateAnnouncement(e) {
    e.preventDefault();

    const announcement = {
        title: document.getElementById('annTitle').value,
        message: document.getElementById('annMessage').value,
        type: document.getElementById('annType').value
    };

    try {
        const response = await fetch('/api/announcements', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(announcement)
        });

        if (response.ok) {
            showToast('Announcement created successfully!', 'success');
            document.getElementById('announcementModal').style.display = 'none';
            document.getElementById('announcementForm').reset();
            loadAnnouncements();
        } else {
            showToast('Failed to create announcement', 'error');
        }
    } catch (error) {
        console.error('Error creating announcement:', error);
        showToast('Failed to create announcement', 'error');
    }
}

async function deleteAnnouncement(id) {
    if (!confirm('Are you sure you want to delete this announcement?')) {
        return;
    }

    try {
        const response = await fetch(`/api/announcements/${id}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            showToast('Announcement deleted successfully!', 'success');
            loadAnnouncements();
        } else {
            showToast('Failed to delete announcement', 'error');
        }
    } catch (error) {
        console.error('Error deleting announcement:', error);
        showToast('Failed to delete announcement', 'error');
    }
}

function switchTab(tabName) {
    // Update tab buttons
    document.querySelectorAll('.admin-tabs .tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.tab === tabName) {
            btn.classList.add('active');
        }
    });

    // Update tab content
    document.querySelectorAll('.admin-section .tab-content').forEach(content => {
        content.classList.remove('active');
    });
    document.getElementById(tabName).classList.add('active');
}

async function handleLogout() {
    try {
        const response = await fetch('/api/logout', {
            method: 'POST'
        });

        if (response.ok) {
            showToast('Logged out successfully', 'success');
            setTimeout(() => {
                window.location.href = '/';
            }, 1000);
        }
    } catch (error) {
        console.error('Logout error:', error);
    }
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString();
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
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
