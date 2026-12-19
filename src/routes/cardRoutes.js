import express from "express";
import { verifyToken } from "../middleware/authMiddleware.js";

import {
  getCards,
  addCard,
  setDefaultCard,
  deleteCard
} from "../controllers/cardController.js";

const router = express.Router();

router.use(verifyToken);

router.get("/", getCards);
router.post("/", addCard);
router.patch("/:id/default", setDefaultCard);
router.delete("/:id", deleteCard);

export default router;