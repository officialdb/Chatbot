// ============================================
// Staff.js — Enhanced Staff Dashboard Logic
// ============================================

(function () {
  'use strict';

  // ---------- Auth Check ----------
  const token = localStorage.getItem('token');
  const name = localStorage.getItem('name');
  const role = localStorage.getItem('role');

  if (!token || role !== 'staff') {
    window.location.href = 'index.html';
    return;
  }

  const userId = parseJwt(token).id;
  document.getElementById('userName').textContent = name;

  // ---------- DOM Elements ----------
  const sessionList = document.getElementById('sessionList');
  const chatMessages = document.getElementById('chatMessages');
  const messageInput = document.getElementById('messageInput');
  const sendBtn = document.getElementById('sendBtn');
  const panelHeader = document.getElementById('panelHeader');
  const panelStudentName = document.getElementById('panelStudentName');
  const panelCategory = document.getElementById('panelCategory');
  const resolveBtn = document.getElementById('resolveBtn');
  const emptyState = document.getElementById('emptyState');
  const loadingSpinner = document.getElementById('loadingSpinner');
  const chatInputBar = document.getElementById('chatInputBar');
  const typingIndicator = document.getElementById('typingIndicator');
  const typingName = document.getElementById('typingName');
  const emojiBtn = document.getElementById('emojiBtn');
  const emojiPicker = document.getElementById('emojiPicker');
  const emojiGrid = document.getElementById('emojiGrid');
  const toastContainer = document.getElementById('toastContainer');

  // ---------- State ----------
  let sessions = [];
  let currentSession = null;
  let currentStudentId = null;
  let socket = null;
  let typingTimeout = null;
  let isTyping = false;
  let unreadCount = 0;
  const originalTitle = document.title;
  const onlineUserIds = new Set();

  // ---------- Request Notification Permission ----------
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }

  // ---------- Socket.IO Connection ----------
  socket = io({ auth: { token } });

  socket.on('connect_error', (err) => {
    console.error('Socket connection error:', err.message);
  });

  // ---------- Online Status ----------
  socket.on('online_users', (userIds) => {
    userIds.forEach(id => onlineUserIds.add(id));
    renderSessionList();
  });

  socket.on('user_online', (data) => {
    onlineUserIds.add(data.user_id);
    renderSessionList();
    // Update panel header
    if (currentSession && currentSession.student_id === data.user_id) {
      updatePanelOnlineStatus(true);
    }
  });

  socket.on('user_offline', (data) => {
    onlineUserIds.delete(data.user_id);
    renderSessionList();
    if (currentSession && currentSession.student_id === data.user_id) {
      updatePanelOnlineStatus(false);
    }
  });

  function updatePanelOnlineStatus(isOnline) {
    const studentName = currentSession.student_name || 'Student';
    const dot = `<span class="status-dot ${isOnline ? 'online' : 'offline'}"></span>`;
    panelStudentName.innerHTML = `${dot} ${escapeHtml(studentName)}`;
  }

  // ---------- Load Sessions ----------
  loadSessions();

  async function loadSessions() {
    try {
      const res = await fetch('/api/sessions', {
        headers: { 'Authorization': 'Bearer ' + token }
      });

      sessions = await res.json();
      renderSessionList();

      const firstOpen = sessions.find(s => s.status === 'open');
      if (firstOpen) {
        await selectSession(firstOpen.session_id);
      }
    } catch (err) {
      console.error('Failed to load sessions:', err);
    }
  }

  function renderSessionList() {
    sessionList.innerHTML = '';

    if (sessions.length === 0) {
      sessionList.innerHTML = '<li style="padding: 2rem; text-align: center; color: #888;">No enquiries yet</li>';
      return;
    }

    sessions.forEach(session => {
      const li = document.createElement('li');
      li.classList.add('session-item');
      if (currentSession && currentSession.session_id === session.session_id) {
        li.classList.add('active');
      }

      const time = new Date(session.started_at).toLocaleDateString([], { month: 'short', day: 'numeric' });
      const isOnline = onlineUserIds.has(session.student_id);
      const dot = `<span class="status-dot ${isOnline ? 'online' : 'offline'}"></span>`;

      li.innerHTML = `
        <div class="session-details">
          <div class="session-name">${dot}${escapeHtml(session.student_name || 'Student')}</div>
          <div class="session-category">${escapeHtml(session.category)}</div>
          <div class="session-time">${time}</div>
        </div>
        <div class="session-meta">
          <span class="status-badge ${session.status}">${session.status}</span>
          ${session.unread_count > 0 ? `<span class="unread-badge">${session.unread_count}</span>` : ''}
        </div>
      `;

      li.addEventListener('click', () => selectSession(session.session_id));
      sessionList.appendChild(li);
    });
  }

  async function selectSession(sessionId) {
    const session = sessions.find(s => s.session_id === sessionId);
    if (!session) return;

    currentSession = session;
    currentStudentId = session.student_id;

    // Update panel header
    panelHeader.classList.remove('hidden');
    const isOnline = onlineUserIds.has(session.student_id);
    const dot = `<span class="status-dot ${isOnline ? 'online' : 'offline'}"></span>`;
    panelStudentName.innerHTML = `${dot} ${escapeHtml(session.student_name || 'Student')}`;
    panelCategory.textContent = session.category;

    if (session.status === 'open') {
      chatInputBar.classList.remove('hidden');
      messageInput.disabled = false;
      messageInput.placeholder = 'Type a message here';
      resolveBtn.disabled = false;
      resolveBtn.textContent = 'Resolve';
    } else {
      chatInputBar.classList.remove('hidden');
      messageInput.disabled = true;
      messageInput.placeholder = 'This session has been resolved';
      resolveBtn.disabled = true;
      resolveBtn.textContent = 'Resolved';
    }

    renderSessionList();
    await loadMessages(sessionId);

    socket.emit('mark_read', { session_id: sessionId });
    session.unread_count = 0;
    renderSessionList();
  }

  async function loadMessages(sessionId) {
    try {
      chatMessages.innerHTML = '';
      loadingSpinner.classList.remove('hidden');
      emptyState.classList.add('hidden');

      const res = await fetch(`/api/messages/${sessionId}`, {
        headers: { 'Authorization': 'Bearer ' + token }
      });

      const messages = await res.json();
      loadingSpinner.classList.add('hidden');

      if (messages.length === 0) {
        chatMessages.innerHTML = '<div class="empty-state"><div class="icon">✉️</div><p>No messages in this session yet.</p></div>';
        return;
      }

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

  // ---------- Auto-grow Textarea + Typing ----------
  messageInput.addEventListener('input', () => {
    sendBtn.disabled = !messageInput.value.trim();
    autoGrow(messageInput);

    if (!isTyping && currentStudentId) {
      isTyping = true;
      socket.emit('typing', { session_id: currentSession?.session_id, receiver_id: currentStudentId });
    }

    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
      isTyping = false;
      if (currentStudentId) {
        socket.emit('stop_typing', { session_id: currentSession?.session_id, receiver_id: currentStudentId });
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
    if (!text || !currentSession || !currentStudentId) return;

    socket.emit('send_message', {
      session_id: currentSession.session_id,
      receiver_id: currentStudentId,
      message_text: text
    });

    isTyping = false;
    socket.emit('stop_typing', { session_id: currentSession.session_id, receiver_id: currentStudentId });

    messageInput.value = '';
    messageInput.style.height = 'auto';
    sendBtn.disabled = true;
  }

  // ---------- Receive Message ----------
  socket.on('receive_message', (msg) => {
    if (currentSession && msg.session_id === currentSession.session_id) {
      if (chatMessages.querySelector(`[data-message-id="${msg.message_id}"]`)) return;

      renderMessage(msg);
      scrollToBottom();

      if (msg.sender_id !== userId) {
        socket.emit('mark_read', { session_id: currentSession.session_id });
        playNotificationSound();

        if (document.hidden) {
          showDesktopNotification('New message', msg.message_text);
          unreadCount++;
          updateTabTitle();
        }
      }
    } else {
      // Different session
      const session = sessions.find(s => s.session_id === msg.session_id);
      if (session && msg.sender_id !== userId) {
        session.unread_count = (session.unread_count || 0) + 1;

        sessions = sessions.filter(s => s.session_id !== msg.session_id);
        sessions.unshift(session);
        renderSessionList();

        showToast(session.student_name || 'Student', msg.message_text);
        playNotificationSound();

        if (document.hidden) {
          showDesktopNotification(session.student_name || 'New message', msg.message_text);
          unreadCount++;
          updateTabTitle();
        }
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
      typingName.textContent = data.name || 'Student';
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
      const n = new Notification(title, { body, icon: '📋' });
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

  // ---------- Resolve Session ----------
  resolveBtn.addEventListener('click', async () => {
    if (!currentSession) return;

    resolveBtn.disabled = true;
    resolveBtn.textContent = 'Resolving...';

    try {
      const res = await fetch(`/api/sessions/${currentSession.session_id}/resolve`, {
        method: 'PATCH',
        headers: { 'Authorization': 'Bearer ' + token }
      });

      if (res.ok) {
        currentSession.status = 'resolved';
        const session = sessions.find(s => s.session_id === currentSession.session_id);
        if (session) session.status = 'resolved';

        messageInput.disabled = true;
        messageInput.placeholder = 'This session has been resolved';
        resolveBtn.textContent = 'Resolved';
        renderSessionList();
      } else {
        resolveBtn.disabled = false;
        resolveBtn.textContent = 'Resolve';
        alert('Failed to resolve session.');
      }
    } catch (err) {
      resolveBtn.disabled = false;
      resolveBtn.textContent = 'Resolve';
      console.error('Resolve error:', err);
    }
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
