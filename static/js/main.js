// Main JavaScript for home page

document.addEventListener('DOMContentLoaded', () => {
    loadStats();
    loadAnnouncements();
    checkUserSession();
    setupDarkMode();
});

async function loadStats() {
    try {
        // Fetch notes count
        const notesResponse = await fetch('/api/notes');
        const notes = await notesResponse.json();
        document.getElementById('notesCount').textContent = notes.length;

        // Fetch videos count
        const videosResponse = await fetch('/api/videos');
        const videos = await videosResponse.json();
        document.getElementById('videosCount').textContent = videos.length;

        // Animate numbers
        animateValue('notesCount', 0, notes.length, 1000);
        animateValue('videosCount', 0, videos.length, 1000);
    } catch (error) {
        console.error('Error loading stats:', error);
    }
}

async function loadAnnouncements() {
    try {
        const response = await fetch('/api/announcements');
        const announcements = await response.json();

        const banner = document.getElementById('announcementBanner');
        
        if (announcements.length > 0) {
            const latest = announcements[0];
            banner.innerHTML = `
                <div class="announcement-banner ${latest.type}">
                    <strong>${latest.title}:</strong> ${latest.message}
                    <span class="announcement-close" onclick="this.parentElement.parentElement.remove()">×</span>
                </div>
            `;
        }
    } catch (error) {
        console.error('Error loading announcements:', error);
    }
}

async function checkUserSession() {
    try {
        const response = await fetch('/api/current-user');
        const data = await response.json();

        const authButtons = document.getElementById('authButtons');
        
        if (data.user !== null) {
            authButtons.innerHTML = `
                <a href="/profile" class="btn btn-secondary">${data.username}</a>
                ${data.is_admin ? '<a href="/admin" class="btn btn-secondary">Admin</a>' : ''}
                <button id="logoutBtn" class="btn btn-secondary">Logout</button>
            `;

            const logoutBtn = document.getElementById('logoutBtn');
            if (logoutBtn) {
                logoutBtn.addEventListener('click', handleLogout);
            }
        }
    } catch (error) {
        console.error('Error checking user session:', error);
    }
}

async function handleLogout() {
    try {
        const response = await fetch('/api/logout', {
            method: 'POST'
        });

        if (response.ok) {
            showToast('Logged out successfully', 'success');
            setTimeout(() => {
                location.reload();
            }, 1000);
        }
    } catch (error) {
        console.error('Logout error:', error);
    }
}

function setupDarkMode() {
    const darkModeToggle = document.getElementById('darkModeToggle');
    if (darkModeToggle) {
        darkModeToggle.addEventListener('click', toggleDarkMode);
        // Load saved preference
        if (localStorage.getItem('darkMode') === 'enabled') {
            document.body.classList.add('dark-mode');
            darkModeToggle.textContent = '☀️';
        }
    }
}

function toggleDarkMode() {
    document.body.classList.toggle('dark-mode');
    const darkModeToggle = document.getElementById('darkModeToggle');
    
    if (document.body.classList.contains('dark-mode')) {
        localStorage.setItem('darkMode', 'enabled');
        darkModeToggle.textContent = '☀️';
    } else {
        localStorage.setItem('darkMode', 'disabled');
        darkModeToggle.textContent = '🌙';
    }
}

function animateValue(id, start, end, duration) {
    const element = document.getElementById(id);
    const range = end - start;
    const increment = range / (duration / 16);
    let current = start;

    const timer = setInterval(() => {
        current += increment;
        if (current >= end) {
            element.textContent = end;
            clearInterval(timer);
        } else {
            element.textContent = Math.floor(current);
        }
    }, 16);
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
