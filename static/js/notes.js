// Notes page JavaScript

let allNotes = [];
let currentUser = null;

document.addEventListener('DOMContentLoaded', () => {
    checkUserAuth();
    loadNotes();
    setupEventListeners();
});

async function checkUserAuth() {
    try {
        const response = await fetch('/api/current-user');
        const data = await response.json();
        currentUser = data;
        
        // Hide upload button if not admin
        const uploadBtn = document.getElementById('uploadNoteBtn');
        if (uploadBtn && (!data.user || !data.is_admin)) {
            uploadBtn.style.display = 'none';
        }
    } catch (error) {
        console.error('Error checking user auth:', error);
    }
}

function setupEventListeners() {
    const uploadBtn = document.getElementById('uploadNoteBtn');
    const modal = document.getElementById('uploadModal');
    const closeBtn = modal.querySelector('.close');
    const uploadForm = document.getElementById('uploadNoteForm');
    const categoryFilter = document.getElementById('categoryFilter');
    const searchInput = document.getElementById('searchNotes');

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

    uploadForm.addEventListener('submit', handleUpload);
    categoryFilter.addEventListener('change', filterNotes);
    searchInput.addEventListener('input', filterNotes);
}

async function loadNotes() {
    try {
        const response = await fetch('/api/notes');
        allNotes = await response.json();
        displayNotes(allNotes);
    } catch (error) {
        console.error('Error loading notes:', error);
        showError('Failed to load notes');
    }
}

function displayNotes(notes) {
    const grid = document.getElementById('notesGrid');
    
    if (notes.length === 0) {
        grid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: #6B7280;">No notes found</p>';
        return;
    }

    grid.innerHTML = notes.map(note => `
        <div class="content-card">
            <h3>${escapeHtml(note.title)}</h3>
            <p>${escapeHtml(note.description)}</p>
            <div class="meta">
                <span class="category">${escapeHtml(note.category)}</span>
                <span class="date">${formatDate(note.upload_date)}</span>
            </div>
            <div class="actions">
                <a href="/downloads/notes/${note.filename}" class="btn btn-primary" download>Download</a>
                <button class="btn btn-secondary" onclick="deleteNote('${note._id}')">Delete</button>
            </div>
        </div>
    `).join('');
}

async function handleUpload(e) {
    e.preventDefault();
    
    const formData = new FormData();
    formData.append('title', document.getElementById('noteTitle').value);
    formData.append('description', document.getElementById('noteDescription').value);
    formData.append('category', document.getElementById('noteCategory').value);
    formData.append('file', document.getElementById('noteFile').files[0]);

    try {
        const response = await fetch('/api/notes', {
            method: 'POST',
            body: formData
        });

        if (response.ok) {
            document.getElementById('uploadModal').style.display = 'none';
            document.getElementById('uploadNoteForm').reset();
            loadNotes();
            showSuccess('Note uploaded successfully!');
        } else {
            showError('Failed to upload note');
        }
    } catch (error) {
        console.error('Error uploading note:', error);
        showError('Failed to upload note');
    }
}

async function deleteNote(id) {
    if (!confirm('Are you sure you want to delete this note?')) {
        return;
    }

    try {
        const response = await fetch(`/api/notes/${id}`, {
            method: 'DELETE'
        });

        if (response.ok) {
            loadNotes();
            showSuccess('Note deleted successfully!');
        } else {
            showError('Failed to delete note');
        }
    } catch (error) {
        console.error('Error deleting note:', error);
        showError('Failed to delete note');
    }
}

function filterNotes() {
    const category = document.getElementById('categoryFilter').value;
    const search = document.getElementById('searchNotes').value.toLowerCase();

    let filtered = allNotes;

    if (category !== 'all') {
        filtered = filtered.filter(note => note.category === category);
    }

    if (search) {
        filtered = filtered.filter(note => 
            note.title.toLowerCase().includes(search) ||
            note.description.toLowerCase().includes(search)
        );
    }

    displayNotes(filtered);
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
