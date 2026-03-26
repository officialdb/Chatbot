const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/auth');

// All routes protected by auth middleware
router.use(authMiddleware);

// GET /api/messages/:session_id
router.get('/:session_id', async (req, res) => {
  try {
    const { session_id } = req.params;

    // Verify the user is a participant in this session
    const [sessions] = await pool.query(
      'SELECT student_id, staff_id FROM session WHERE session_id = ?',
      [session_id]
    );

    if (sessions.length === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }

    const session = sessions[0];

    if (req.user.id !== session.student_id && req.user.id !== session.staff_id) {
      return res.status(403).json({ error: 'You are not a participant in this session' });
    }

    // Return all messages ordered by sent_at
    const [messages] = await pool.query(
      'SELECT message_id, session_id, sender_id, receiver_id, message_text, sent_at, is_read FROM message WHERE session_id = ? ORDER BY sent_at ASC',
      [session_id]
    );

    return res.status(200).json(messages);
  } catch (err) {
    console.error('Get messages error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
