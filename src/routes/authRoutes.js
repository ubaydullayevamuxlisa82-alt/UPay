
import express from "express";

import {
  sendOtp,
  registerPhone,
  loginPhone,
  loginAdmin,
  getMe
} from "../controllers/authController.js";

import { verifyToken } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/send-otp", sendOtp);
router.post("/register-phone", registerPhone);
router.post("/login-phone", loginPhone);
router.post("/admin/login", loginAdmin);
router.get("/me", verifyToken, getMe);

export default router;
