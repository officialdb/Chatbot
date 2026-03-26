const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../db');
require('dotenv').config({ path: __dirname + '/../.env' });

// GET /api/auth/departments (public — for registration dropdown)
router.get('/departments', async (req, res) => {
  try {
    const [departments] = await pool.query('SELECT dept_id, dept_name, dept_code FROM department ORDER BY dept_name');
    return res.status(200).json(departments);
  } catch (err) {
    console.error('Get departments error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/register (students only — staff created by admin)
router.post('/register', async (req, res) => {
  try {
    const { full_name, username, email, password, dept_id } = req.body;

    // Validate required fields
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

    // Hash password
    const password_hash = await bcrypt.hash(password, 10);

    // Insert user as student (only students can self-register)
    await pool.query(
      'INSERT INTO user (full_name, username, password_hash, email, role, dept_id) VALUES (?, ?, ?, ?, ?, ?)',
      [full_name, username, password_hash, email, 'student', dept_id]
    );

    return res.status(201).json({ message: 'Account created successfully' });
  } catch (err) {
    console.error('Registration error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const [users] = await pool.query(
      'SELECT user_id, full_name, username, password_hash, role, dept_id FROM user WHERE username = ?',
      [username]
    );

    if (users.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = users[0];

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user.user_id, role: user.role, name: user.full_name, dept_id: user.dept_id },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    return res.status(200).json({
      token,
      role: user.role,
      name: user.full_name,
      dept_id: user.dept_id
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
