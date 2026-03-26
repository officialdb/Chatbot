// ============================================
// Student.js — Enhanced Student Chat Logic
// ============================================

(function () {
  'use strict';

  // ---------- Auth Check ----------
  const token = localStorage.getItem('token');
  const name = localStorage.getItem('name');
  const role = localStorage.getItem('role');

  if (!token || role !== 'student') {
    window.location.href = 'index.html';
    return;
  }

  const userId = parseJwt(token).id;
  document.getElementById('userName').textContent = name;

  // ---------- DOM Elements ----------
  const chatMessages = document.getElementById('chatMessages');
  const messageInput = document.getElementById('messageInput');
  const sendBtn = document.getElementById('sendBtn');
  const newEnquiryBtn = document.getElementById('newEnquiryBtn');
  const enquiryModal = document.getElementById('enquiryModal');
  const startEnquiryBtn = document.getElementById('startEnquiryBtn');
  const cancelEnquiryBtn = document.getElementById('cancelEnquiryBtn');
  const categorySelect = document.getElementById('category');
  const sessionInfo = document.getElementById('sessionInfo');
  const emptyState = document.getElementById('emptyState');
  const loadingSpinner = document.getElementById('loadingSpinner');
  const typingIndicator = document.getElementById('typingIndicator');
  const typingName = document.getElementById('typingName');
  const emojiBtn = document.getElementById('emojiBtn');
  const emojiPicker = document.getElementById('emojiPicker');
  const emojiGrid = document.getElementById('emojiGrid');
  const toastContainer = document.getElementById('toastContainer');

  // ---------- State ----------
  let currentSession = null;
  let currentReceiverId = null;
  let socket = null;
  let typingTimeout = null;
  let isTyping = false;
  let unreadCount = 0;
  const originalTitle = document.title;

  // ---------- Request Notification Permission ----------
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }

  // ---------- Socket.IO Connection ----------
  socket = io({ auth: { token } });

  socket.on('connect_error', (err) => {
    console.error('Socket connection error:', err.message);
  });

  // ---------- Load Sessions on Start ----------
  loadSessions();

  async function loadSessions() {
    try {
      loadingSpinner.classList.remove('hidden');
      emptyState.classList.add('hidden');

      const res = await fetch('/api/sessions', {
        headers: { 'Authorization': 'Bearer ' + token }
      });

      const sessions = await res.json();
      loadingSpinner.classList.add('hidden');

      if (sessions.length > 0) {
        const openSession = sessions.find(s => s.status === 'open') || sessions[0];
        await selectSession(openSession);
      } else {
        emptyState.classList.remove('hidden');
      }
    } catch (err) {
      loadingSpinner.classList.add('hidden');
      console.error('Failed to load sessions:', err);
    }
  }

  async function selectSession(session) {
    currentSession = session;
    currentReceiverId = session.staff_id;

    sessionInfo.innerHTML = `
      <strong>${session.category}</strong> — 
      Staff: ${session.staff_name || 'Awaiting assignment'} — 
      <span class="status-badge ${session.status}">${session.status}</span>
    `;

    if (session.status !== 'open') {
      messageInput.disabled = true;
      sendBtn.disabled = true;
      messageInput.placeholder = 'This session has been resolved';
    } else {
      messageInput.disabled = false;
      messageInput.placeholder = 'Type a message here';
    }

    await loadMessages(session.session_id);
    socket.emit('mark_read', { session_id: session.session_id });
  }

  async function loadMessages(sessionId) {
    try {
      chatMessages.innerHTML = '';
      loadingSpinner.classList.remove('hidden');

      const res = await fetch(`/api/messages/${sessionId}`, {
        headers: { 'Authorization': 'Bearer ' + token }
      });

      const messages = await res.json();
      loadingSpinner.classList.add('hidden');

      if (messages.length === 0) {
        chatMessages.innerHTML = '<div class="empty-state"><div class="icon">✉️</div><p>No messages yet. Send a message to start the conversation.</p></div>';
        return;
      }

      emptyState.classList.add('hidden');
      messages.forEach(msg => renderMessage(msg));
      scrollToBottom();
    } catch (err) {
      loadingSpinner.classList.add('hidden');
      console.error('Failed to load messages:', err);
    }
  }

  // ---------- Render Message ----------
  function renderMessage(msg) {
    const empty = chatMessages.querySelector('.empty-state');
    if (empty) empty.remove();

    const isSent = msg.sender_id === userId;
    const bubble = document.createElement('div');
    bubble.classList.add('message-bubble', isSent ? 'sent' : 'received');
    bubble.setAttribute('data-message-id', msg.message_id);

    const time = new Date(msg.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    let receiptHtml = '';
    if (isSent) {
      const tickClass = msg.is_read ? 'read-receipt read' : 'read-receipt';
      receiptHtml = `<span class="${tickClass}">${msg.is_read ? '✓✓' : '✓'}</span>`;
    }

    bubble.innerHTML = `
      <span>${escapeHtml(msg.message_text)}</span>
      <div class="message-meta">
        <span class="message-time">${time}</span>
        ${receiptHtml}
      </div>
    `;

    chatMessages.appendChild(bubble);
  }

  function scrollToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  // ---------- Auto-grow Textarea ----------
  messageInput.addEventListener('input', () => {
    sendBtn.disabled = !messageInput.value.trim();
    autoGrow(messageInput);

    // Typing indicator
    if (!isTyping && currentReceiverId) {
      isTyping = true;
      socket.emit('typing', { session_id: currentSession?.session_id, receiver_id: currentReceiverId });
    }

    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
      isTyping = false;
      if (currentReceiverId) {
        socket.emit('stop_typing', { session_id: currentSession?.session_id, receiver_id: currentReceiverId });
      }
    }, 500);
  });

  function autoGrow(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  }

  messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !sendBtn.disabled) {
      e.preventDefault();
      sendMessage();
    }
  });

  sendBtn.addEventListener('click', sendMessage);

  function sendMessage() {
    const text = messageInput.value.trim();
    if (!text || !currentSession || !currentReceiverId) return;

    socket.emit('send_message', {
      session_id: currentSession.session_id,
      receiver_id: currentReceiverId,
      message_text: text
    });

    // Stop typing
    isTyping = false;
    socket.emit('stop_typing', { session_id: currentSession.session_id, receiver_id: currentReceiverId });

    messageInput.value = '';
    messageInput.style.height = 'auto';
    sendBtn.disabled = true;
  }

  // ---------- Receive Message ----------
  socket.on('receive_message', (msg) => {
    if (currentSession && msg.session_id === currentSession.session_id) {
      // Don't render duplicates
      if (chatMessages.querySelector(`[data-message-id="${msg.message_id}"]`)) return;

      renderMessage(msg);
      scrollToBottom();

      if (msg.sender_id !== userId) {
        socket.emit('mark_read', { session_id: currentSession.session_id });
        playNotificationSound();

        // Desktop notification if tab unfocused
        if (document.hidden) {
          showDesktopNotification('New message', msg.message_text);
          unreadCount++;
          updateTabTitle();
        }
      }
    } else if (msg.sender_id !== userId) {
      // Message for a different session
      showToast('New message', msg.message_text);
      playNotificationSound();

      if (document.hidden) {
        showDesktopNotification('New message', msg.message_text);
        unreadCount++;
        updateTabTitle();
      }
    }
  });

  // ---------- Read Receipts ----------
  socket.on('messages_read', (data) => {
    if (currentSession && data.session_id === currentSession.session_id) {
      document.querySelectorAll('.read-receipt:not(.read)').forEach(el => {
        el.classList.add('read');
        el.textContent = '✓✓';
      });
    }
  });

  // ---------- Typing Indicators ----------
  socket.on('user_typing', (data) => {
    if (currentSession && data.session_id === currentSession.session_id) {
      typingName.textContent = data.name || 'Staff';
      typingIndicator.classList.add('visible');
      scrollToBottom();
    }
  });

  socket.on('user_stop_typing', (data) => {
    if (currentSession && data.session_id === currentSession.session_id) {
      typingIndicator.classList.remove('visible');
    }
  });

  // ---------- Tab Focus ----------
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      unreadCount = 0;
      updateTabTitle();
    }
  });

  function updateTabTitle() {
    document.title = unreadCount > 0 ? `(${unreadCount}) ${originalTitle}` : originalTitle;
  }

  // ---------- Desktop Notifications ----------
  function showDesktopNotification(title, body) {
    if ('Notification' in window && Notification.permission === 'granted') {
      const n = new Notification(title, { body, icon: '💬' });
      n.onclick = () => { window.focus(); n.close(); };
      setTimeout(() => n.close(), 5000);
    }
  }

  // ---------- Toast Notifications ----------
  function showToast(title, body) {
    const toast = document.createElement('div');
    toast.classList.add('toast');
    toast.innerHTML = `
      <div class="toast-title">${escapeHtml(title)}</div>
      <div class="toast-body">${escapeHtml(body)}</div>
    `;
    toast.addEventListener('click', () => {
      toast.classList.add('removing');
      setTimeout(() => toast.remove(), 300);
    });
    toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('removing');
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }

  // ---------- Notification Sound ----------
  function playNotificationSound() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      osc.frequency.setValueAtTime(600, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.3);
    } catch (e) { /* audio not supported */ }
  }

  // ---------- Emoji Picker ----------
  const emojis = ['😊','😂','❤️','👍','🙏','🎉','🔥','✅','😢','😮','👋','🤔','💯','⭐','🙌','📚','✍️','📝','💬','🎓','📖','🏫','👩‍🏫','👨‍🎓','📋','📌','✨','👏','😄','🤗','😎'];

  emojis.forEach(emoji => {
    const btn = document.createElement('button');
    btn.classList.add('emoji-item');
    btn.textContent = emoji;
    btn.addEventListener('click', () => {
      messageInput.value += emoji;
      messageInput.focus();
      sendBtn.disabled = !messageInput.value.trim();
      emojiPicker.classList.remove('visible');
    });
    emojiGrid.appendChild(btn);
  });

  emojiBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    emojiPicker.classList.toggle('visible');
  });

  document.addEventListener('click', (e) => {
    if (!emojiPicker.contains(e.target) && e.target !== emojiBtn) {
      emojiPicker.classList.remove('visible');
    }
  });

  // ---------- New Enquiry Modal ----------
  newEnquiryBtn.addEventListener('click', () => {
    enquiryModal.classList.add('active');
  });

  cancelEnquiryBtn.addEventListener('click', () => {
    enquiryModal.classList.remove('active');
    categorySelect.value = '';
  });

  startEnquiryBtn.addEventListener('click', async () => {
    const category = categorySelect.value;
    if (!category) { alert('Please select a category.'); return; }

    startEnquiryBtn.disabled = true;
    startEnquiryBtn.textContent = 'Creating...';

    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
        body: JSON.stringify({ category })
      });

      const data = await res.json();

      if (res.ok) {
        enquiryModal.classList.remove('active');
        categorySelect.value = '';

        const newSession = {
          session_id: data.session_id,
          staff_id: data.staff_id,
          staff_name: data.staff_name,
          category: category,
          status: 'open'
        };

        currentSession = newSession;
        currentReceiverId = data.staff_id;
        emptyState.classList.add('hidden');

        sessionInfo.innerHTML = `
          <strong>${category}</strong> — 
          Staff: ${data.staff_name || 'Awaiting assignment'} — 
          <span class="status-badge open">open</span>
        `;

        chatMessages.innerHTML = '<div class="empty-state"><div class="icon">🎉</div><p>Session created! Send your enquiry message.</p></div>';
        messageInput.disabled = false;
        messageInput.placeholder = 'Type a message here';
        messageInput.focus();
      } else {
        alert(data.error || 'Failed to create session.');
      }
    } catch (err) {
      alert('Network error. Please try again.');
    }

    startEnquiryBtn.disabled = false;
    startEnquiryBtn.textContent = 'Start Enquiry';
  });

  // ---------- Logout ----------
  document.getElementById('logoutBtn').addEventListener('click', () => {
    localStorage.clear();
    window.location.href = 'index.html';
  });

  // ---------- Utilities ----------
  function parseJwt(token) {
    try {
      const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(base64));
    } catch (e) { return {}; }
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
})();
