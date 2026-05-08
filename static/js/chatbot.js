/* ════════════════════════════════════════
   Raichur Health-Reach — Chatbot Module
   AI-Powered First-Aid Assistant
   ════════════════════════════════════════ */

function toggleChatbot() {
    const panel = document.getElementById('chatbot-panel');
    panel.classList.toggle('hidden');
}

function sendQuickMsg(msg) {
    document.getElementById('chat-input').value = msg;
    document.getElementById('chat-form').dispatchEvent(new Event('submit'));
}

function initChatbot() {
    const form = document.getElementById('chat-form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('chat-input');
        const message = input.value.trim();
        if (!message) return;

        // Add user message
        appendMessage(message, 'user');
        input.value = '';

        // Show typing indicator
        const typingId = showTyping();

        try {
            const res = await fetch('/api/chatbot', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message })
            });
            const data = await res.json();
            removeTyping(typingId);

            // Format markdown-like bold text
            let response = data.response || 'Sorry, I could not process that. Please try again.';
            response = response.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
            response = response.replace(/\n/g, '<br>');

            appendMessage(response, 'bot', true);
        } catch (err) {
            removeTyping(typingId);
            appendMessage('⚠️ Connection error. For emergencies, call <strong>108</strong> immediately!', 'bot', true);
        }
    });
}

function appendMessage(text, type, isHtml = false) {
    const container = document.getElementById('chat-messages');
    const div = document.createElement('div');
    div.className = `chat-msg ${type}`;

    const bubble = document.createElement('div');
    bubble.className = `msg-bubble ${type}`;
    if (isHtml) {
        bubble.innerHTML = text;
    } else {
        bubble.textContent = text;
    }

    div.appendChild(bubble);
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function showTyping() {
    const container = document.getElementById('chat-messages');
    const div = document.createElement('div');
    const id = 'typing-' + Date.now();
    div.id = id;
    div.className = 'chat-msg bot';
    div.innerHTML = `<div class="msg-bubble bot typing-dots"><span></span><span></span><span></span></div>`;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
    return id;
}

function removeTyping(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
}
