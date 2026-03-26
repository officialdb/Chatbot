// ============================================
// Auth.js — Login & Registration Logic
// ============================================

(function () {
  'use strict';

  // Show success message from redirect (if any)
  const params = new URLSearchParams(window.location.search);
  if (params.get('registered') === 'true') {
    const successEl = document.getElementById('successMsg');
    if (successEl) {
      successEl.textContent = 'Registration successful! Please log in.';
      successEl.classList.add('visible');
    }
  }

  // ---------- Load Departments (for registration page) ----------
  const deptSelect = document.getElementById('dept_id');
  if (deptSelect) {
    fetch('/api/auth/departments')
      .then(res => res.json())
      .then(departments => {
        deptSelect.innerHTML = '<option value="">Select your department</option>';
        departments.forEach(dept => {
          const opt = document.createElement('option');
          opt.value = dept.dept_id;
          opt.textContent = `${dept.dept_name} (${dept.dept_code})`;
          deptSelect.appendChild(opt);
        });
      })
      .catch(() => {
        deptSelect.innerHTML = '<option value="">Failed to load departments</option>';
      });
  }

  // ---------- LOGIN ----------
  const loginForm = document.getElementById('loginForm');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const errorEl = document.getElementById('errorMsg');
      errorEl.classList.remove('visible');

      const username = document.getElementById('username').value.trim();
      const password = document.getElementById('password').value;

      if (!username || !password) {
        errorEl.textContent = 'Please fill in all fields.';
        errorEl.classList.add('visible');
        return;
      }

      const loginBtn = document.getElementById('loginBtn');
      loginBtn.disabled = true;
      loginBtn.textContent = 'Logging in...';

      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });

        const data = await res.json();

        if (!res.ok) {
          errorEl.textContent = data.error || 'Login failed. Please try again.';
          errorEl.classList.add('visible');
          loginBtn.disabled = false;
          loginBtn.textContent = 'Login';
          return;
        }

        // Store token and user info
        localStorage.setItem('token', data.token);
        localStorage.setItem('role', data.role);
        localStorage.setItem('name', data.name);
        localStorage.setItem('dept_id', data.dept_id);

        // Redirect based on role
        if (data.role === 'student') {
          window.location.href = 'student.html';
        } else if (data.role === 'staff') {
          window.location.href = 'staff.html';
        } else if (data.role === 'admin') {
          window.location.href = 'admin.html';
        }
      } catch (err) {
        errorEl.textContent = 'Network error. Please try again.';
        errorEl.classList.add('visible');
        loginBtn.disabled = false;
        loginBtn.textContent = 'Login';
      }
    });
  }

  // ---------- REGISTER ----------
  const registerForm = document.getElementById('registerForm');
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const errorEl = document.getElementById('errorMsg');
      errorEl.classList.remove('visible');

      const full_name = document.getElementById('full_name').value.trim();
      const username = document.getElementById('username').value.trim();
      const email = document.getElementById('email').value.trim();
      const password = document.getElementById('password').value;
      const confirm_password = document.getElementById('confirm_password').value;
      const dept_id = document.getElementById('dept_id').value;

      // Validate fields
      if (!full_name || !username || !email || !password || !dept_id) {
        errorEl.textContent = 'Please fill in all required fields.';
        errorEl.classList.add('visible');
        return;
      }

      if (password !== confirm_password) {
        errorEl.textContent = 'Passwords do not match.';
        errorEl.classList.add('visible');
        return;
      }

      if (password.length < 6) {
        errorEl.textContent = 'Password must be at least 6 characters.';
        errorEl.classList.add('visible');
        return;
      }

      const registerBtn = document.getElementById('registerBtn');
      registerBtn.disabled = true;
      registerBtn.textContent = 'Registering...';

      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            full_name,
            username,
            email,
            password,
            dept_id: parseInt(dept_id)
          })
        });

        const data = await res.json();

        if (!res.ok) {
          errorEl.textContent = data.error || 'Registration failed. Please try again.';
          errorEl.classList.add('visible');
          registerBtn.disabled = false;
          registerBtn.textContent = 'Register';
          return;
        }

        // Redirect to login with success message
        window.location.href = 'index.html?registered=true';
      } catch (err) {
        errorEl.textContent = 'Network error. Please try again.';
        errorEl.classList.add('visible');
        registerBtn.disabled = false;
        registerBtn.textContent = 'Register';
      }
    });
  }
})();
