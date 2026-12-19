import express from "express";

import { verifyToken } from "../middleware/authMiddleware.js";

import {
  getServices,
  getAccounts,
  addAccount,
  deleteAccount,
  makePayment,
  getPayments
} from "../controllers/utilityController.js";

const router = express.Router();

// Barcha yo'nalishlar token talab qiladi
router.use(verifyToken);

router.get("/services", getServices);

router.get("/accounts", getAccounts);
router.post("/accounts", addAccount);
router.delete("/accounts/:id", deleteAccount);

router.post("/accounts/:id/payments", makePayment);

router.get("/payments", getPayments);

export default router;