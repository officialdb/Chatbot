# Real-Time Student Enquiry Chat Box

## Overview
A real-time, bidirectional chat application designed for students and staff at Federal Polytechnic Nekede. This platform allows students to easily create enquiry sessions across different university departments (e.g., Course Registration, Examination, Results) and chat directly with assigned staff members to resolve their issues.

## Key Features
- **Role-Based Interfaces:** Dedicated, optimized dashboards for Students, Staff, and Super Admins.
- **Real-Time Communication:** Powered by Socket.IO for instant message delivery without page reloads.
- **Interactive Enhancements:** Supports live typing indicators ("User is typing..."), online/offline status dots, read receipts (✓/✓✓), emoji pickers, and smooth micro-animations.
- **Live Notifications:** Includes in-app toast notifications, browser desktop push notifications, unread count tab badges, and notification sounds.
- **Admin Dashboard:** Secure portal for the Super Admin to create and manage Staff accounts across different departments.

## Tech Stack
- **Frontend:** HTML5, CSS3 (Custom Properties, Flexbox/Grid), Vanilla JavaScript (ES6+).
- **Backend:** Node.js (v18+), Express.js (v4+).
- **Real-Time Engine:** Socket.IO.
- **Database:** MySQL 8+.
- **Authentication & Security:** JSON Web Tokens (JWT) for session management, bcrypt (10 salt rounds) for password hashing, and parameterized SQL queries to prevent SQL injection.

---

## Getting Started

### Prerequisites
1. **Node.js** (v18 or higher) installed on your machine.
2. **MySQL** installed and running (e.g., via XAMPP, WAMP, or MySQL Workbench).

### 1. Database Setup
1. Start your local MySQL server (e.g., start MySQL from the XAMPP Control Panel).
2. Import the provided schema file to automatically create the database, tables, and seed accounts.
   - **Using command line:** 
     ```bash
     # If you have no password (default for XAMPP):
     mysql -u root < database/schema.sql
     
     # If you have a root password:
     mysql -u root -p < database/schema.sql
     ```
   - **Using phpMyAdmin (XAMPP):** Go to `http://localhost/phpmyadmin`, click "Import", choose the `database/schema.sql` file, and click "Import" / "Go".

### 2. Configure Environment Variables
1. Create a new file named `.env` inside the `server/` directory (the path should be `server/.env`).
2. Add the following configuration. If you are using XAMPP, the MySQL root password is empty by default:
```env
PORT=3000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=chatbox_db
JWT_SECRET=chatbox_super_secret_key_2024
JWT_EXPIRES_IN=8h
```

### 3. Install Dependencies
Open a terminal in the project root directory and run:
```bash
npm install
```

### 4. Start the Application
To run the server in development mode (auto-restarts on file changes):
```bash
npm run dev
```
*Alternatively, use `npm start` for standard mode.*

---

## Using the Application

Open your browser and navigate to: `http://localhost:3000`

### Test Accounts
All seed accounts use the default password: `password123`

#### 1. Super Admin
- **Username:** `admin_1`
- **Role:** Can create new Staff accounts and assign them to departments via the Admin Panel.

#### 2. Staff
- **Usernames:** `staff_okafor`, `staff_adaeze`
- **Role:** Can view incoming student enquiries, reply to messages, and mark sessions as "Resolved".

#### 3. Students
- **Usernames:** `student_emeka`, `student_chioma`
- **Role:** Can create new enquiries, select categories, and chat with staff.

*(Note: New students can self-register directly from the login page).*
