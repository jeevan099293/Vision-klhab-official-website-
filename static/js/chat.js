// Chat page JavaScript

let socket;
let username = '';
let currentRoom = 'general';

document.addEventListener('DOMContentLoaded', () => {
    setupUsernameModal();
});

function setupUsernameModal() {
    const usernameForm = document.getElementById('usernameForm');
    
    usernameForm.addEventListener('submit', (e) => {
        e.preventDefault();
        username = document.getElementById('username').value.trim();
        
        if (username) {
            document.getElementById('usernameModal').style.display = 'none';
            initializeChat();
        }
    });
}

function initializeChat() {
    // Initialize Socket.IO connection
    socket = io();

    setupSocketListeners();
    setupChatEventListeners();
    registerAdminIfNeeded();
    
    // Join default room
    socket.emit('join', { username, room: currentRoom });
    loadChatHistory(currentRoom);
}

function setupSocketListeners() {
    socket.on('connect', () => {
        console.log('Connected to server');
        document.getElementById('onlineCount').textContent = 'Connected';
    });

    socket.on('disconnect', () => {
        console.log('Disconnected from server');
        document.getElementById('onlineCount').textContent = 'Disconnected';
    });

    socket.on('message', (data) => {
        displayMessage(data);
    });

    socket.on('connected', (data) => {
        console.log(data.message);
    });

    // For admins: receive doubt notifications from the help room
    socket.on('doubt_notification', (data) => {
        // Mark clearly as a doubt so admins notice it
        const tagged = {
            ...data,
            message: '[DOUBT] ' + data.message
        };
        displayMessage(tagged);
    });
}

async function registerAdminIfNeeded() {
    try {
        const res = await fetch('/api/current-user');
        const data = await res.json();
        if (data && data.is_admin) {
            socket.emit('join_admin', { username: data.username || 'Admin' });
        }
    } catch (err) {
        console.error('Error checking admin status for chat:', err);
    }
}

function setupChatEventListeners() {
    const messageInput = document.getElementById('messageInput');
    const sendBtn = document.getElementById('sendBtn');
    const roomItems = document.querySelectorAll('.room-item');

    sendBtn.addEventListener('click', sendMessage);
    
    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });

    roomItems.forEach(item => {
        item.addEventListener('click', () => {
            switchRoom(item.dataset.room);
        });
    });
}

function sendMessage() {
    const input = document.getElementById('messageInput');
    const message = input.value.trim();

    if (message && socket) {
        socket.emit('send_message', {
            username,
            message,
            room: currentRoom
        });
        input.value = '';
    }
}

function displayMessage(data) {
    const messagesContainer = document.getElementById('chatMessages');
    const messageDiv = document.createElement('div');
    
    if (data.username === 'System') {
        messageDiv.className = 'message system';
    } else if (data.username === username) {
        messageDiv.className = 'message own';
    } else {
        messageDiv.className = 'message';
    }

    const time = new Date(data.timestamp).toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit' 
    });

    if (data.username !== 'System') {
        messageDiv.innerHTML = `
            <div class="message-header">
                <span class="message-username">${escapeHtml(data.username)}</span>
                <span class="message-time">${time}</span>
            </div>
            <div class="message-content">${escapeHtml(data.message)}</div>
        `;
    } else {
        messageDiv.innerHTML = `
            <div class="message-content">${escapeHtml(data.message)}</div>
        `;
    }

    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

async function loadChatHistory(room) {
    try {
        const response = await fetch(`/api/chat/history/${room}`);
        const messages = await response.json();
        
        document.getElementById('chatMessages').innerHTML = '';
        messages.forEach(msg => displayMessage(msg));
    } catch (error) {
        console.error('Error loading chat history:', error);
    }
}

function switchRoom(room) {
    if (room === currentRoom) return;

    // Leave current room
    socket.emit('leave', { username, room: currentRoom });

    // Update UI
    document.querySelectorAll('.room-item').forEach(item => {
        item.classList.remove('active');
    });
    document.querySelector(`[data-room="${room}"]`).classList.add('active');

    // Join new room
    currentRoom = room;
    socket.emit('join', { username, room: currentRoom });

    // Update room name
    const roomNames = {
        'general': 'General Chat',
        'study': 'Study Group',
        'help': 'Help & Support',
        'announcements': 'Announcements'
    };
    document.getElementById('currentRoomName').textContent = roomNames[room];

    // Load history for new room
    loadChatHistory(room);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
