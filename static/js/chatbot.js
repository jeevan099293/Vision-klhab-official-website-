// Frontend logic for Vision and SkillHub chatbots

async function sendChatbotMessage(endpoint, inputId, messagesId, formId) {
    const input = document.getElementById(inputId);
    const messagesEl = document.getElementById(messagesId);
    const formEl = document.getElementById(formId);
    if (!input || !messagesEl || !formEl) return;

    const text = input.value.trim();
    if (!text) return;

    // Append user message
    const userBubble = document.createElement('div');
    userBubble.className = 'chatbot-bubble user';
    userBubble.textContent = text;
    messagesEl.appendChild(userBubble);
    messagesEl.scrollTop = messagesEl.scrollHeight;

    input.value = '';
    input.disabled = true;
    formEl.querySelector('button[type="submit"]').disabled = true;

    try {
        const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: text })
        });

        const data = await res.json();
        const botBubble = document.createElement('div');
        botBubble.className = 'chatbot-bubble bot';

        if (!res.ok || data.error) {
            botBubble.textContent = data.error || 'Sorry, something went wrong with the assistant.';
        } else {
            botBubble.textContent = data.reply;
        }

        messagesEl.appendChild(botBubble);
        messagesEl.scrollTop = messagesEl.scrollHeight;
    } catch (err) {
        const errorBubble = document.createElement('div');
        errorBubble.className = 'chatbot-bubble bot';
        errorBubble.textContent = 'Network error talking to the assistant.';
        messagesEl.appendChild(errorBubble);
        messagesEl.scrollTop = messagesEl.scrollHeight;
    } finally {
        input.disabled = false;
        formEl.querySelector('button[type="submit"]').disabled = false;
        input.focus();
    }
}

function setupChatbots() {
    const visionPanel = document.getElementById('visionChatbot');
    const skillhubPanel = document.getElementById('skillhubChatbot');

    const openVisionBtn = document.getElementById('openVisionChat');
    const openSkillhubBtn = document.getElementById('openSkillhubChat');

    const topVisionToggle = document.getElementById('visionChatToggle');
    const topSkillhubToggle = document.getElementById('skillhubChatToggle');

    function openPanel(panel) {
        if (!panel) return;
        panel.classList.remove('hidden');
    }

    function closePanel(panel) {
        if (!panel) return;
        panel.classList.add('hidden');
    }

    if (openVisionBtn) {
        openVisionBtn.addEventListener('click', () => openPanel(visionPanel));
    }
    if (openSkillhubBtn) {
        openSkillhubBtn.addEventListener('click', () => openPanel(skillhubPanel));
    }

    if (topVisionToggle) {
        topVisionToggle.addEventListener('click', () => {
            if (topSkillhubToggle) topSkillhubToggle.classList.remove('active');
            topVisionToggle.classList.add('active');
            openPanel(visionPanel);
        });
    }

    if (topSkillhubToggle) {
        topSkillhubToggle.addEventListener('click', () => {
            if (topVisionToggle) topVisionToggle.classList.remove('active');
            topSkillhubToggle.classList.add('active');
            openPanel(skillhubPanel);
        });
    }

    document.querySelectorAll('.chatbot-close').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            const panel = document.getElementById(targetId);
            closePanel(panel);
        });
    });

    const visionForm = document.getElementById('visionChatForm');
    if (visionForm) {
        visionForm.addEventListener('submit', (e) => {
            e.preventDefault();
            sendChatbotMessage('/api/chatbot/vision', 'visionInput', 'visionMessages', 'visionChatForm');
        });
    }

    const skillhubForm = document.getElementById('skillhubChatForm');
    if (skillhubForm) {
        skillhubForm.addEventListener('submit', (e) => {
            e.preventDefault();
            sendChatbotMessage('/api/chatbot/skillhub', 'skillhubInput', 'skillhubMessages', 'skillhubChatForm');
        });
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupChatbots);
} else {
    setupChatbots();
}
