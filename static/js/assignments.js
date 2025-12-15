// Assignments page logic - admin creates, students view/download

let assignments = [];
let currentUser = null;

document.addEventListener('DOMContentLoaded', () => {
    initAssignmentsPage();
});

async function initAssignmentsPage() {
    await fetchCurrentUserForAssignments();
    setupAssignmentEvents();
    await loadAssignments();
}

async function fetchCurrentUserForAssignments() {
    try {
        const res = await fetch('/api/current-user');
        const data = await res.json();
        currentUser = data;

        const createBtn = document.getElementById('createAssignmentBtn');
        if (createBtn && (!data || !data.is_admin)) {
            createBtn.style.display = 'none';
        }
    } catch (err) {
        console.error('Error fetching current user for assignments:', err);
    }
}

function setupAssignmentEvents() {
    const createBtn = document.getElementById('createAssignmentBtn');
    const modal = document.getElementById('assignmentModal');
    if (!modal) return;

    const closeBtn = modal.querySelector('.close');
    const form = document.getElementById('assignmentForm');

    if (createBtn) {
        createBtn.addEventListener('click', () => {
            modal.style.display = 'block';
        });
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            modal.style.display = 'none';
        });
    }

    window.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });

    if (form) {
        form.addEventListener('submit', handleCreateAssignment);
    }
}

async function loadAssignments() {
    try {
        const res = await fetch('/api/assignments');
        if (!res.ok) return;
        assignments = await res.json();
        renderAssignments();
    } catch (err) {
        console.error('Error loading assignments:', err);
    }
}

function renderAssignments() {
    const container = document.getElementById('assignmentsList');
    if (!container) return;

    if (!assignments.length) {
        container.innerHTML = '<p class="section-subtitle">No assignments posted yet.</p>';
        return;
    }

    const isAdmin = currentUser && currentUser.is_admin;

    container.innerHTML = assignments.map(a => {
        const created = a.created_at ? new Date(a.created_at).toLocaleString() : '';
        const due = a.due_date ? new Date(a.due_date).toLocaleDateString() : 'Not set';
        const fileLink = a.filename
            ? `<a href="/downloads/assignments/${a.filename}" class="btn btn-secondary" download>Download File</a>`
            : '';
        const adminActions = isAdmin
            ? `<button class="btn btn-secondary" onclick="deleteAssignment('${a._id}')">Delete</button>`
            : '';

        return `
            <div class="content-card">
                <h3>${escapeHtml(a.title || '')}</h3>
                <p>${escapeHtml(a.description || '')}</p>
                <div class="meta">
                    <span class="category">${escapeHtml(a.subject || 'General')}</span>
                    <span class="date">Due: ${due}</span>
                </div>
                <div class="meta">
                    <span class="date">Posted by ${escapeHtml(a.uploader_name || 'Admin')} on ${created}</span>
                </div>
                <div class="actions">
                    ${fileLink}
                    ${adminActions}
                </div>
            </div>
        `;
    }).join('');
}

async function handleCreateAssignment(e) {
    e.preventDefault();

    const formData = new FormData();
    formData.append('title', document.getElementById('assignmentTitle').value.trim());
    formData.append('description', document.getElementById('assignmentDescription').value.trim());
    formData.append('subject', document.getElementById('assignmentSubject').value.trim());
    formData.append('due_date', document.getElementById('assignmentDueDate').value);
    const file = document.getElementById('assignmentFile').files[0];
    if (file) {
        formData.append('file', file);
    }

    try {
        const res = await fetch('/api/assignments', {
            method: 'POST',
            body: formData,
        });

        if (res.ok) {
            if (typeof showToast === 'function') {
                showToast('Assignment created successfully', 'success');
            }
            document.getElementById('assignmentForm').reset();
            document.getElementById('assignmentModal').style.display = 'none';
            await loadAssignments();
        } else {
            const err = await res.json().catch(() => ({}));
            if (typeof showToast === 'function') {
                showToast(err.error || 'Failed to create assignment', 'error');
            }
        }
    } catch (error) {
        console.error('Error creating assignment:', error);
        if (typeof showToast === 'function') {
            showToast('Failed to create assignment', 'error');
        }
    }
}

async function deleteAssignment(id) {
    if (!confirm('Delete this assignment?')) return;

    try {
        const res = await fetch(`/api/assignments/${id}`, {
            method: 'DELETE',
        });
        if (res.ok) {
            if (typeof showToast === 'function') {
                showToast('Assignment deleted', 'success');
            }
            await loadAssignments();
        } else {
            if (typeof showToast === 'function') {
                showToast('Failed to delete assignment', 'error');
            }
        }
    } catch (err) {
        console.error('Error deleting assignment:', err);
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
}
