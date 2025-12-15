// Profile page JavaScript

let currentUser = null;

document.addEventListener('DOMContentLoaded', () => {
    loadCurrentUser();
    setupEventListeners();
});

function setupEventListeners() {
    // Tab switching
    const tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.dataset.tab;
            switchTab(tabName);
        });
    });

    // Dark mode toggle
    const darkModeToggle = document.getElementById('darkModeToggle');
    if (darkModeToggle) {
        darkModeToggle.addEventListener('click', toggleDarkMode);
        // Load saved preference
        if (localStorage.getItem('darkMode') === 'enabled') {
            document.body.classList.add('dark-mode');
            darkModeToggle.textContent = '☀️';
        }
    }

    // Logout
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
}

async function loadCurrentUser() {
    try {
        const response = await fetch('/api/current-user');
        const data = await response.json();
        
        if (data.user !== null) {
            currentUser = data;
            displayUserInfo();
            loadFavorites();
        } else {
            window.location.href = '/login';
        }
    } catch (error) {
        console.error('Error loading user:', error);
    }
}

function displayUserInfo() {
    document.getElementById('profileUsername').textContent = currentUser.username;
    document.getElementById('profileEmail').textContent = currentUser.email;
    document.getElementById('userInitial').textContent = currentUser.username.charAt(0).toUpperCase();
}

async function loadFavorites() {
    try {
        const response = await fetch('/api/favorites');
        const favorites = await response.json();
        
        document.getElementById('favoritesCount').textContent = favorites.length;
        
        const favoritesGrid = document.getElementById('favoritesGrid');
        
        if (favorites.length === 0) {
            favoritesGrid.innerHTML = '<p style="text-align: center; color: #6B7280;">No favorites yet</p>';
            return;
        }

        // Load details for each favorite
        const favoriteItems = await Promise.all(favorites.map(async (fav) => {
            const endpoint = fav.content_type === 'note' ? '/api/notes' : '/api/videos';
            const response = await fetch(endpoint);
            const items = await response.json();
            return items.find(item => item._id === fav.content_id);
        }));

        favoritesGrid.innerHTML = favoriteItems.filter(Boolean).map(item => `
            <div class="content-card">
                <h3>${escapeHtml(item.title)}</h3>
                <p>${escapeHtml(item.description)}</p>
                <div class="actions">
                    <button class="btn btn-favorite active" onclick="removeFavorite('${item._id}')">❤️</button>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading favorites:', error);
    }
}

async function removeFavorite(contentId) {
    try {
        const response = await fetch(`/api/favorites/${contentId}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            showToast('Removed from favorites', 'success');
            loadFavorites();
        }
    } catch (error) {
        console.error('Error removing favorite:', error);
    }
}

function switchTab(tabName) {
    // Update tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.tab === tabName) {
            btn.classList.add('active');
        }
    });

    // Update tab content
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.remove('active');
    });
    document.getElementById(tabName).classList.add('active');

    // Load content for the selected tab
    if (tabName === 'uploads') {
        loadMyUploads();
    } else if (tabName === 'comments') {
        loadMyComments();
    }
}

async function loadMyUploads() {
    // Implementation for loading user's uploads
    document.getElementById('uploadsGrid').innerHTML = '<p style="text-align: center;">Loading...</p>';
}

async function loadMyComments() {
    // Implementation for loading user's comments
    document.getElementById('commentsGrid').innerHTML = '<p style="text-align: center;">Loading...</p>';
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

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
