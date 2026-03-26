const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const pool = require('../db');
const authMiddleware = require('../middleware/auth');

// All admin routes require auth + admin role
router.use(authMiddleware);
router.use((req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
});

// POST /api/admin/create-staff
router.post('/create-staff', async (req, res) => {
  try {
    const { full_name, username, email, password, dept_id } = req.body;

    if (!full_name || !username || !email || !password || !dept_id) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    // Check if username or email already exists
    const [existing] = await pool.query(
      'SELECT user_id FROM user WHERE username = ? OR email = ?',
      [username, email]
    );

    if (existing.length > 0) {
      return res.status(409).json({ error: 'Username or email already exists' });
    }

    const password_hash = await bcrypt.hash(password, 10);

    await pool.query(
      'INSERT INTO user (full_name, username, password_hash, email, role, dept_id) VALUES (?, ?, ?, ?, ?, ?)',
      [full_name, username, password_hash, email, 'staff', dept_id]
    );

    return res.status(201).json({ message: 'Staff account created successfully' });
  } catch (err) {
    console.error('Create staff error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/staff — list all staff
router.get('/staff', async (req, res) => {
  try {
    const [staff] = await pool.query(
      `SELECT u.user_id, u.full_name, u.username, u.email, u.is_active, u.created_at,
              d.dept_name
       FROM user u
       LEFT JOIN department d ON u.dept_id = d.dept_id
       WHERE u.role = 'staff'
       ORDER BY u.created_at DESC`
    );
    return res.status(200).json(staff);
  } catch (err) {
    console.error('Get staff error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/departments — list departments
router.get('/departments', async (req, res) => {
  try {
    const [departments] = await pool.query('SELECT dept_id, dept_name, dept_code FROM department ORDER BY dept_name');
    return res.status(200).json(departments);
  } catch (err) {
    console.error('Get departments error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
