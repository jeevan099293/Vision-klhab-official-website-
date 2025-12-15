// Videos page JavaScript

let allVideos = [];
let currentUser = null;

document.addEventListener('DOMContentLoaded', () => {
    checkUserAuth();
    loadVideos();
    setupEventListeners();
});

async function checkUserAuth() {
    try {
        const response = await fetch('/api/current-user');
        const data = await response.json();
        currentUser = data;
        
        // Hide upload button if not admin
        const uploadBtn = document.getElementById('uploadVideoBtn');
        if (uploadBtn && (!data.user || !data.is_admin)) {
            uploadBtn.style.display = 'none';
        }
    } catch (error) {
        console.error('Error checking user auth:', error);
    }
}

function setupEventListeners() {
    const uploadBtn = document.getElementById('uploadVideoBtn');
    const modal = document.getElementById('uploadModal');
    const closeBtn = modal.querySelector('.close');
    const uploadForm = document.getElementById('uploadVideoForm');
    const subjectFilter = document.getElementById('subjectFilter');
    const searchInput = document.getElementById('searchVideos');

    uploadBtn.addEventListener('click', () => {
        modal.style.display = 'block';
    });

    closeBtn.addEventListener('click', () => {
        modal.style.display = 'none';
    });

    window.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });

    // Video player modal
    const playerModal = document.getElementById('videoPlayerModal');
    const playerClose = playerModal.querySelector('.close');
    
    playerClose.addEventListener('click', () => {
        playerModal.style.display = 'none';
        document.getElementById('videoPlayer').pause();
    });

    uploadForm.addEventListener('submit', handleUpload);
    subjectFilter.addEventListener('change', filterVideos);
    searchInput.addEventListener('input', filterVideos);
}

async function loadVideos() {
    try {
        const response = await fetch('/api/videos');
        allVideos = await response.json();
        displayVideos(allVideos);
    } catch (error) {
        console.error('Error loading videos:', error);
        showError('Failed to load videos');
    }
}

function displayVideos(videos) {
    const grid = document.getElementById('videosGrid');
    
    if (videos.length === 0) {
        grid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: #6B7280;">No videos found</p>';
        return;
    }

    grid.innerHTML = videos.map(video => `
        <div class="content-card">
            <h3>${escapeHtml(video.title)}</h3>
            <p>${escapeHtml(video.description)}</p>
            <div class="meta">
                <span class="category">${escapeHtml(video.subject)}</span>
                <span class="date">${formatDate(video.upload_date)}</span>
            </div>
            <div class="actions">
                <button class="btn btn-primary" onclick="playVideo('${video._id}', '${escapeHtml(video.title)}', '${escapeHtml(video.description)}', '${video.filename}')">Play</button>
                <a href="/downloads/videos/${video.filename}" class="btn btn-secondary" download>Download</a>
                <button class="btn btn-secondary" onclick="deleteVideo('${video._id}')">Delete</button>
            </div>
        </div>
    `).join('');
}

function playVideo(id, title, description, filename) {
    const modal = document.getElementById('videoPlayerModal');
    const player = document.getElementById('videoPlayer');
    const titleEl = document.getElementById('videoPlayerTitle');
    const descEl = document.getElementById('videoPlayerDescription');

    titleEl.textContent = title;
    descEl.textContent = description;
    player.src = `/downloads/videos/${filename}`;
    
    modal.style.display = 'block';
    player.play();
}

async function handleUpload(e) {
    e.preventDefault();
    
    const formData = new FormData();
    formData.append('title', document.getElementById('videoTitle').value);
    formData.append('description', document.getElementById('videoDescription').value);
    formData.append('subject', document.getElementById('videoSubject').value);
    formData.append('file', document.getElementById('videoFile').files[0]);

    const progressDiv = document.getElementById('uploadProgress');
    const progressFill = document.getElementById('progressFill');
    const progressText = document.getElementById('progressText');

    progressDiv.style.display = 'block';
    progressFill.style.width = '0%';

    try {
        const xhr = new XMLHttpRequest();

        xhr.upload.addEventListener('progress', (e) => {
            if (e.lengthComputable) {
                const percentComplete = (e.loaded / e.total) * 100;
                progressFill.style.width = percentComplete + '%';
                progressText.textContent = `Uploading... ${Math.round(percentComplete)}%`;
            }
        });

        xhr.addEventListener('load', () => {
            if (xhr.status === 201) {
                document.getElementById('uploadModal').style.display = 'none';
                document.getElementById('uploadVideoForm').reset();
                progressDiv.style.display = 'none';
                loadVideos();
                showSuccess('Video uploaded successfully!');
            } else {
                showError('Failed to upload video');
            }
        });

        xhr.addEventListener('error', () => {
            showError('Failed to upload video');
        });

        xhr.open('POST', '/api/videos');
        xhr.send(formData);
    } catch (error) {
        console.error('Error uploading video:', error);
        showError('Failed to upload video');
        progressDiv.style.display = 'none';
    }
}

async function deleteVideo(id) {
    if (!confirm('Are you sure you want to delete this video?')) {
        return;
    }

    try {
        const response = await fetch(`/api/videos/${id}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            loadVideos();
            showSuccess('Video deleted successfully!');
        } else {
            showError('Failed to delete video');
        }
    } catch (error) {
        console.error('Error deleting video:', error);
        showError('Failed to delete video');
    }
}

function filterVideos() {
    const subject = document.getElementById('subjectFilter').value;
    const search = document.getElementById('searchVideos').value.toLowerCase();

    let filtered = allVideos;

    if (subject !== 'all') {
        filtered = filtered.filter(video => video.subject === subject);
    }

    if (search) {
        filtered = filtered.filter(video => 
            video.title.toLowerCase().includes(search) ||
            video.description.toLowerCase().includes(search)
        );
    }

    displayVideos(filtered);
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

function showSuccess(message) {
    alert(message); // You can replace with a better notification system
}

function showError(message) {
    alert(message); // You can replace with a better notification system
}
