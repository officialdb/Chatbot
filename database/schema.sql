-- ============================================
-- Real-Time Student Enquiry Chat Box
-- Database Schema + Seed Data
-- ============================================

CREATE DATABASE IF NOT EXISTS chatbox_db;
USE chatbox_db;

-- 1. DEPARTMENT
CREATE TABLE department (
  dept_id INT AUTO_INCREMENT PRIMARY KEY,
  dept_name VARCHAR(100) NOT NULL,
  dept_code VARCHAR(10) NOT NULL UNIQUE,
  head_staff_id INT NULL
);

-- 2. USER
CREATE TABLE user (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  email VARCHAR(100) NOT NULL UNIQUE,
  role ENUM('student', 'staff', 'admin') NOT NULL,
  dept_id INT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  is_active TINYINT(1) DEFAULT 1,
  FOREIGN KEY (dept_id) REFERENCES department(dept_id)
);

-- 3. SESSION
CREATE TABLE session (
  session_id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  staff_id INT NULL,
  category VARCHAR(100) NOT NULL,
  status ENUM('open', 'resolved', 'closed') DEFAULT 'open',
  started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  ended_at DATETIME NULL,
  FOREIGN KEY (student_id) REFERENCES user(user_id),
  FOREIGN KEY (staff_id) REFERENCES user(user_id)
);

-- 4. MESSAGE
CREATE TABLE message (
  message_id INT AUTO_INCREMENT PRIMARY KEY,
  session_id INT NOT NULL,
  sender_id INT NOT NULL,
  receiver_id INT NOT NULL,
  message_text TEXT NOT NULL,
  sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  is_read TINYINT(1) DEFAULT 0,
  FOREIGN KEY (session_id) REFERENCES session(session_id),
  FOREIGN KEY (sender_id) REFERENCES user(user_id),
  FOREIGN KEY (receiver_id) REFERENCES user(user_id)
);

-- ============================================
-- SEED DATA
-- ============================================

-- Departments
INSERT INTO department (dept_name, dept_code) VALUES
('Computer Science', 'CSC'),
('Electrical Engineering', 'EEE'),
('Mechanical Engineering', 'MEE'),
('Mass Communication', 'MCM'),
('Business Administration', 'BAM');

-- Staff accounts (password: password123)
-- bcrypt hash of 'password123' with 10 salt rounds
INSERT INTO user (full_name, username, password_hash, email, role, dept_id) VALUES
('Dr. Okafor Chinedu', 'staff_okafor', '$2b$10$brwJEm7aH9tbmrKa.Z3szeNBa95RePjC/7e1e4/9zHvSBUHfKo2.G', 'okafor@fpn.edu.ng', 'staff', 1),
('Mrs. Adaeze Nwosu', 'staff_adaeze', '$2b$10$brwJEm7aH9tbmrKa.Z3szeNBa95RePjC/7e1e4/9zHvSBUHfKo2.G', 'adaeze@fpn.edu.ng', 'staff', 1);

-- Student accounts (password: password123)
INSERT INTO user (full_name, username, password_hash, email, role, dept_id) VALUES
('Emeka Obi', 'student_emeka', '$2b$10$brwJEm7aH9tbmrKa.Z3szeNBa95RePjC/7e1e4/9zHvSBUHfKo2.G', 'emeka@student.fpn.edu.ng', 'student', 1),
('Chioma Eze', 'student_chioma', '$2b$10$brwJEm7aH9tbmrKa.Z3szeNBa95RePjC/7e1e4/9zHvSBUHfKo2.G', 'chioma@student.fpn.edu.ng', 'student', 1);

-- Admin accounts (password: password123)
INSERT INTO user (full_name, username, password_hash, email, role, dept_id) VALUES
('Super Admin', 'admin_1', '$2b$10$brwJEm7aH9tbmrKa.Z3szeNBa95RePjC/7e1e4/9zHvSBUHfKo2.G', 'admin@fpn.edu.ng', 'admin', NULL);

-- Update department head
UPDATE department SET head_staff_id = 1 WHERE dept_id = 1;
