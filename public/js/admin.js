// ============================================
// Admin.js — Admin Panel Logic
// ============================================

(function () {
  'use strict';

  // ---------- Auth Check ----------
  const token = localStorage.getItem('token');
  const name = localStorage.getItem('name');
  const role = localStorage.getItem('role');

  if (!token || role !== 'admin') {
    window.location.href = 'index.html';
    return;
  }

  document.getElementById('userName').textContent = name;

  // ---------- DOM Elements ----------
  const navItems = document.querySelectorAll('.nav-item');
  const createStaffForm = document.getElementById('createStaffForm');
  const staffTableBody = document.getElementById('staffTableBody');
  const deptSelect = document.getElementById('staff_dept_id');
  const errorMsg = document.getElementById('staffErrorMsg');
  const successMsg = document.getElementById('staffSuccessMsg');

  // ---------- Navigation ----------
  navItems.forEach(item => {
    item.addEventListener('click', () => {
      navItems.forEach(n => n.classList.remove('active'));
      item.classList.add('active');

      const panel = item.getAttribute('data-panel');
      document.getElementById('panel-create-staff').classList.toggle('hidden', panel !== 'create-staff');
      document.getElementById('panel-staff-list').classList.toggle('hidden', panel !== 'staff-list');

      if (panel === 'staff-list') loadStaffList();
    });
  });

  // ---------- Load Departments ----------
  fetch('/api/admin/departments', {
    headers: { 'Authorization': 'Bearer ' + token }
  })
    .then(res => res.json())
    .then(departments => {
      deptSelect.innerHTML = '<option value="">Select department</option>';
      departments.forEach(dept => {
        const opt = document.createElement('option');
        opt.value = dept.dept_id;
        opt.textContent = `${dept.dept_name} (${dept.dept_code})`;
        deptSelect.appendChild(opt);
      });
    })
    .catch(() => {
      deptSelect.innerHTML = '<option value="">Failed to load</option>';
    });

  // ---------- Create Staff ----------
  createStaffForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorMsg.classList.remove('visible');
    successMsg.classList.remove('visible');

    const full_name = document.getElementById('staff_full_name').value.trim();
    const username = document.getElementById('staff_username').value.trim();
    const email = document.getElementById('staff_email').value.trim();
    const password = document.getElementById('staff_password').value;
    const dept_id = document.getElementById('staff_dept_id').value;

    if (!full_name || !username || !email || !password || !dept_id) {
      errorMsg.textContent = 'Please fill in all fields.';
      errorMsg.classList.add('visible');
      return;
    }

    const btn = document.getElementById('createStaffBtn');
    btn.disabled = true;
    btn.textContent = 'Creating...';

    try {
      const res = await fetch('/api/admin/create-staff', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token
        },
        body: JSON.stringify({ full_name, username, email, password, dept_id: parseInt(dept_id) })
      });

      const data = await res.json();

      if (res.ok) {
        successMsg.textContent = `Staff account "${username}" created successfully!`;
        successMsg.classList.add('visible');
        createStaffForm.reset();
        deptSelect.selectedIndex = 0;
      } else {
        errorMsg.textContent = data.error || 'Failed to create staff account.';
        errorMsg.classList.add('visible');
      }
    } catch (err) {
      errorMsg.textContent = 'Network error. Please try again.';
      errorMsg.classList.add('visible');
    }

    btn.disabled = false;
    btn.textContent = 'Create Staff Account';
  });

  // ---------- Load Staff List ----------
  async function loadStaffList() {
    try {
      const res = await fetch('/api/admin/staff', {
        headers: { 'Authorization': 'Bearer ' + token }
      });

      const staffList = await res.json();

      if (staffList.length === 0) {
        staffTableBody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: #888; padding: 2rem;">No staff members found</td></tr>';
        return;
      }

      staffTableBody.innerHTML = staffList.map(s => `
        <tr>
          <td><strong>${escapeHtml(s.full_name)}</strong></td>
          <td>${escapeHtml(s.username)}</td>
          <td>${escapeHtml(s.email)}</td>
          <td>${escapeHtml(s.dept_name || '—')}</td>
          <td><span class="badge-active">${s.is_active ? 'Active' : 'Inactive'}</span></td>
        </tr>
      `).join('');
    } catch (err) {
      staffTableBody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: #888;">Failed to load</td></tr>';
    }
  }

  // ---------- Logout ----------
  document.getElementById('logoutBtn').addEventListener('click', () => {
    localStorage.clear();
    window.location.href = 'index.html';
  });

  // ---------- Utilities ----------
  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text || '';
    return div.innerHTML;
  }
})();
