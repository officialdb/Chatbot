const jwt = require('jsonwebtoken');
const pool = require('../db');
require('dotenv').config({ path: __dirname + '/../.env' });

/**
 * Strip HTML tags from a string to prevent XSS
 */
function sanitize(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/<[^>]*>/g, '');
}

// Track online users: Map<userId, Set<socketId>>
const onlineUsers = new Map();

function initSocket(io) {
  // Socket.IO authentication middleware
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;

    if (!token) {
      return next(new Error('Authentication error: No token provided'));
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = decoded;
      next();
    } catch (err) {
      return next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.user.id;

    // Join private room
    socket.join('user_' + userId);
    console.log(`User connected: ${userId} (${socket.user.role})`);

    // Track online status
    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);

    // Broadcast online status to all connected clients
    io.emit('user_online', { user_id: userId });

    // Send current online users list to the newly connected socket
    const onlineList = Array.from(onlineUsers.keys());
    socket.emit('online_users', onlineList);

    // Handle send_message
    socket.on('send_message', async (data) => {
      try {
        const { session_id, receiver_id, message_text } = data;

        // Validate message text
        if (!message_text || !message_text.trim()) {
          return;
        }

        // Sanitize message text
        const cleanText = sanitize(message_text.trim());

        // Insert message into database
        const [result] = await pool.query(
          'INSERT INTO message (session_id, sender_id, receiver_id, message_text, is_read) VALUES (?, ?, ?, ?, ?)',
          [session_id, userId, receiver_id, cleanText, 0]
        );

        const messageObj = {
          message_id: result.insertId,
          session_id,
          sender_id: userId,
          receiver_id,
          message_text: cleanText,
          sent_at: new Date().toISOString(),
          is_read: 0
        };

        // Emit to receiver
        io.to('user_' + receiver_id).emit('receive_message', messageObj);

        // Emit back to sender for confirmation
        socket.emit('receive_message', messageObj);
      } catch (err) {
        console.error('Send message error:', err);
      }
    });

    // Handle mark_read
    socket.on('mark_read', async (data) => {
      try {
        const { session_id } = data;

        // Update all messages in this session where receiver is current user
        await pool.query(
          'UPDATE message SET is_read = 1 WHERE session_id = ? AND receiver_id = ?',
          [session_id, userId]
        );

        // Find the other participant to notify
        const [sessions] = await pool.query(
          'SELECT student_id, staff_id FROM session WHERE session_id = ?',
          [session_id]
        );

        if (sessions.length > 0) {
          const session = sessions[0];
          const otherUserId = session.student_id === userId
            ? session.staff_id
            : session.student_id;

          if (otherUserId) {
            io.to('user_' + otherUserId).emit('messages_read', { session_id });
          }
        }
      } catch (err) {
        console.error('Mark read error:', err);
      }
    });

    // Handle typing indicator
    socket.on('typing', async (data) => {
      const { session_id, receiver_id } = data;
      if (receiver_id) {
        io.to('user_' + receiver_id).emit('user_typing', {
          session_id,
          user_id: userId,
          name: socket.user.name
        });
      }
    });

    socket.on('stop_typing', async (data) => {
      const { session_id, receiver_id } = data;
      if (receiver_id) {
        io.to('user_' + receiver_id).emit('user_stop_typing', {
          session_id,
          user_id: userId
        });
      }
    });

    // Handle disconnect
    socket.on('disconnect', () => {
      console.log(`User disconnected: ${userId}`);

      // Remove socket from online tracking
      if (onlineUsers.has(userId)) {
        onlineUsers.get(userId).delete(socket.id);
        if (onlineUsers.get(userId).size === 0) {
          onlineUsers.delete(userId);
          // Broadcast offline status
          io.emit('user_offline', { user_id: userId });
        }
      }
    });
  });
}

module.exports = { initSocket };
