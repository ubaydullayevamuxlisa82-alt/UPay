import "dotenv/config";
import bcrypt from "bcrypt";

import pool from "../config/db.js";
import {
  findUserByUsername,
  createAdminUser
} from "../models/userModel.js";

const createAdmin = async () => {
  try {
    const username = process.env.ADMIN_USERNAME;
    const password = process.env.ADMIN_PASSWORD;

    if (!username || !password || password.length < 12) {
      throw new Error(
        "ADMIN_USERNAME va kamida 12 belgili ADMIN_PASSWORD sozlang"
      );
    }

    const existingAdmin = await findUserByUsername(username);

    if (existingAdmin) {
      console.log("Bu admin akkaunti allaqachon mavjud.");
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    await createAdminUser(
      "UPay Project Manager",
      username,
      passwordHash
    );

    console.log("Admin akkaunti muvaffaqiyatli yaratildi.");
    console.log("Username:", username);
  } catch (error) {
    console.error("Admin yaratishda xatolik:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
};

createAdmin();