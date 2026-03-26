const express = require('express');
const router = express.Router();
const pool = require('../db');
const authMiddleware = require('../middleware/auth');

// All routes protected by auth middleware
router.use(authMiddleware);

// POST /api/sessions (student only)
router.post('/', async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Only students can create sessions' });
    }

    const { category } = req.body;

    if (!category) {
      return res.status(400).json({ error: 'Category is required' });
    }

    // Find an available staff member in the same department
    const [staffList] = await pool.query(
      'SELECT user_id, full_name FROM user WHERE role = ? AND is_active = 1 AND dept_id = ? LIMIT 1',
      ['staff', req.user.dept_id]
    );

    let staff_id = null;
    let staff_name = null;

    if (staffList.length > 0) {
      staff_id = staffList[0].user_id;
      staff_name = staffList[0].full_name;
    }

    // Insert new session
    const [result] = await pool.query(
      'INSERT INTO session (student_id, staff_id, category, status) VALUES (?, ?, ?, ?)',
      [req.user.id, staff_id, category, 'open']
    );

    return res.status(201).json({
      session_id: result.insertId,
      staff_id,
      staff_name
    });
  } catch (err) {
    console.error('Create session error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/sessions
router.get('/', async (req, res) => {
  try {
    let query;
    let params;

    if (req.user.role === 'student') {
      query = `
        SELECT s.session_id, s.student_id, s.staff_id, s.category, s.status, s.started_at, s.ended_at,
               u.full_name AS staff_name,
               (SELECT COUNT(*) FROM message m WHERE m.session_id = s.session_id AND m.receiver_id = ? AND m.is_read = 0) AS unread_count
        FROM session s
        LEFT JOIN user u ON s.staff_id = u.user_id
        WHERE s.student_id = ?
        ORDER BY s.started_at DESC
      `;
      params = [req.user.id, req.user.id];
    } else if (req.user.role === 'staff') {
      query = `
        SELECT s.session_id, s.student_id, s.staff_id, s.category, s.status, s.started_at, s.ended_at,
               u.full_name AS student_name,
               (SELECT COUNT(*) FROM message m WHERE m.session_id = s.session_id AND m.receiver_id = ? AND m.is_read = 0) AS unread_count
        FROM session s
        LEFT JOIN user u ON s.student_id = u.user_id
        WHERE s.staff_id = ?
        ORDER BY s.started_at DESC
      `;
      params = [req.user.id, req.user.id];
    } else {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const [sessions] = await pool.query(query, params);
    return res.status(200).json(sessions);
  } catch (err) {
    console.error('Get sessions error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/sessions/:session_id/resolve (staff only)
router.patch('/:session_id/resolve', async (req, res) => {
  try {
    if (req.user.role !== 'staff') {
      return res.status(403).json({ error: 'Only staff can resolve sessions' });
    }

    const { session_id } = req.params;

    // Verify the staff member owns this session
    const [sessions] = await pool.query(
      'SELECT session_id FROM session WHERE session_id = ? AND staff_id = ?',
      [session_id, req.user.id]
    );

    if (sessions.length === 0) {
      return res.status(404).json({ error: 'Session not found' });
    }

    await pool.query(
      'UPDATE session SET status = ?, ended_at = NOW() WHERE session_id = ?',
      ['resolved', session_id]
    );

    return res.status(200).json({ message: 'Session resolved' });
  } catch (err) {
    console.error('Resolve session error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
