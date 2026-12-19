import pool from "../config/db.js";

// Telefon orqali foydalanuvchini topish
export const findUserByPhone = async (phone) => {
  const result = await pool.query(
    "SELECT * FROM users WHERE phone = $1",
    [phone]
  );

  return result.rows[0];
};

// Admin username orqali topish
export const findUserByUsername = async (username) => {
  const result = await pool.query(
    "SELECT * FROM users WHERE username = $1",
    [username]
  );

  return result.rows[0];
};

// Telefon orqali yangi foydalanuvchi yaratish
export const createPhoneUser = async (fullName, phone, passwordHash) => {
  const result = await pool.query(
    `INSERT INTO users (full_name, phone, password_hash, role)
     VALUES ($1, $2, $3, 'user')
     RETURNING id, full_name, phone, role, created_at`,
    [fullName, phone, passwordHash]
  );

  return result.rows[0];
};

// Admin yaratish
export const createAdminUser = async (
  fullName,
  username,
  passwordHash
) => {
  const result = await pool.query(
    `INSERT INTO users (full_name, username, password_hash, role)
     VALUES ($1, $2, $3, 'admin')
     RETURNING id, full_name, username, role, created_at`,
    [fullName, username, passwordHash]
  );

  return result.rows[0];
};