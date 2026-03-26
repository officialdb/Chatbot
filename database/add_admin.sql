ALTER TABLE user MODIFY COLUMN role ENUM('student', 'staff', 'admin') NOT NULL;
INSERT IGNORE INTO user (full_name, username, password_hash, email, role, dept_id) VALUES ('Super Admin', 'admin_1', '$2b$10$brwJEm7aH9tbmrKa.Z3szeNBa95RePjC/7e1e4/9zHvSBUHfKo2.G', 'admin@fpn.edu.ng', 'admin', NULL);
