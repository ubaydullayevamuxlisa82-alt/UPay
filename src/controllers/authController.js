import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

import {
  findUserByPhone,
  findUserByUsername,
  createPhoneUser
} from "../models/userModel.js";

// Demo OTP kodlari vaqtincha server xotirasida saqlanadi
const otpStore = new Map();

const normalizePhone = (phone) => phone.replace(/\s+/g, "");

const createToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      role: user.role
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );
};

// 1. Demo SMS kodini yuborish
export const sendOtp = async (req, res) => {
  try {
    const phone = normalizePhone(req.body.phone || "");

    if (!/^\+998\d{9}$/.test(phone)) {
      return res.status(400).json({
        message: "Telefon raqamini +998XXXXXXXXX shaklida kiriting"
      });
    }

    const existingUser = await findUserByPhone(phone);

    if (existingUser) {
      return res.status(409).json({
        message: "Bu telefon raqami avval ro‘yxatdan o‘tgan"
      });
    }

    otpStore.set(phone, {
      code: "123456",
      expiresAt: Date.now() + 5 * 60 * 1000
    });

    return res.json({
      message: "Demo tasdiqlash kodi tayyor",
      demoCode: "123456"
    });
  } catch (error) {
    console.error("OTP xatoligi:", error.message);

    return res.status(500).json({
      message: "Serverda xatolik yuz berdi"
    });
  }
};

// 2. Telefonni tasdiqlash va ro‘yxatdan o‘tish
export const registerPhone = async (req, res) => {
  try {
    const fullName = (req.body.fullName || "").trim();
    const phone = normalizePhone(req.body.phone || "");
    const password = req.body.password || "";
    const otp = req.body.otp || "";

    if (!fullName || !phone || !password || !otp) {
      return res.status(400).json({
        message: "Barcha maydonlarni to‘ldiring"
      });
    }

    if (!/^\+998\d{9}$/.test(phone)) {
      return res.status(400).json({
        message: "Telefon raqami noto‘g‘ri"
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Parol kamida 8 ta belgidan iborat bo‘lishi kerak"
      });
    }

    const savedOtp = otpStore.get(phone);

    if (
      !savedOtp ||
      savedOtp.code !== otp ||
      savedOtp.expiresAt < Date.now()
    ) {
      return res.status(400).json({
        message: "Tasdiqlash kodi noto‘g‘ri yoki muddati tugagan"
      });
    }

    const existingUser = await findUserByPhone(phone);

    if (existingUser) {
      return res.status(409).json({
        message: "Bu telefon raqami avval ro‘yxatdan o‘tgan"
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await createPhoneUser(
      fullName,
      phone,
      passwordHash
    );

    otpStore.delete(phone);

    return res.status(201).json({
      message: "Ro‘yxatdan muvaffaqiyatli o‘tdingiz",
      token: createToken(user),
      user
    });
  } catch (error) {
    console.error("Register xatoligi:", error.message);

    return res.status(500).json({
      message: "Ro‘yxatdan o‘tishda xatolik yuz berdi"
    });
  }
};

// 3. Oddiy foydalanuvchi login
export const loginPhone = async (req, res) => {
  try {
    const phone = normalizePhone(req.body.phone || "");
    const password = req.body.password || "";

    const user = await findUserByPhone(phone);

    if (!user || user.role !== "user") {
      return res.status(401).json({
        message: "Telefon raqami yoki parol noto‘g‘ri"
      });
    }

    const passwordMatch = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!passwordMatch) {
      return res.status(401).json({
        message: "Telefon raqami yoki parol noto‘g‘ri"
      });
    }

    return res.json({
      message: "Tizimga muvaffaqiyatli kirdingiz",
      token: createToken(user),
      user: {
        id: user.id,
        full_name: user.full_name,
        phone: user.phone,
        role: user.role
      }
    });
  } catch (error) {
    console.error("Login xatoligi:", error.message);

    return res.status(500).json({
      message: "Kirishda xatolik yuz berdi"
    });
  }
};

// 4. Admin login
export const loginAdmin = async (req, res) => {
  try {
    const username = (req.body.username || "").trim();
    const password = req.body.password || "";

    const admin = await findUserByUsername(username);

    if (!admin || admin.role !== "admin") {
      return res.status(401).json({
        message: "Login yoki parol noto‘g‘ri"
      });
    }

    const passwordMatch = await bcrypt.compare(
      password,
      admin.password_hash
    );

    if (!passwordMatch) {
      return res.status(401).json({
        message: "Login yoki parol noto‘g‘ri"
      });
    }

    return res.json({
      message: "Admin tizimga muvaffaqiyatli kirdi",
      token: createToken(admin),
      user: {
        id: admin.id,
        full_name: admin.full_name,
        username: admin.username,
        role: admin.role
      }
    });
  } catch (error) {
    console.error("Admin login xatoligi:", error.message);

    return res.status(500).json({
      message: "Admin kirishida xatolik yuz berdi"
    });
  }
};

// 5. Joriy foydalanuvchi
export const getMe = async (req, res) => {
  try {
    const result = await (
      await import("../config/db.js")
    ).default.query(
      `SELECT id, full_name, phone, username, role, created_at
       FROM users WHERE id = $1`,
      [req.user.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({
        message: "Foydalanuvchi topilmadi"
      });
    }

    return res.json({ user: result.rows[0] });
  } catch (error) {
    return res.status(500).json({
      message: "Ma’lumotni olishda xatolik"
    });
  }
};