
import pool from "../config/db.js";
import { randomUUID } from "crypto";

// Foydalanuvchining kartalarini olish
export const getCards = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        id,
        card_holder,
        last_four,
        card_type,
        expiry_month,
        expiry_year,
        is_default,
        created_at
       FROM saved_cards
       WHERE user_id = $1
       ORDER BY is_default DESC, id DESC`,
      [req.user.id]
    );

    return res.json(result.rows);
  } catch (error) {
    console.error("Kartalarni olish xatoligi:", error);
    return res.status(500).json({
      message: "Kartalarni olishda xatolik"
    });
  }
};

// Demo karta qo'shish
export const addCard = async (req, res) => {
  try {
    const cardHolder = (req.body.cardHolder || "").trim();
    const cardNumber = (req.body.cardNumber || "").replace(/\s/g, "");
    const cardType = (req.body.cardType || "").toUpperCase();
    const expiryMonth = String(req.body.expiryMonth || "").padStart(2, "0");
    const expiryYear = String(req.body.expiryYear || "");

    if (!cardHolder || !/^\d{16}$/.test(cardNumber)) {
      return res.status(400).json({
        message: "Karta egasi va 16 xonali demo karta raqamini kiriting"
      });
    }

    if (!["HUMO", "UZCARD"].includes(cardType)) {
      return res.status(400).json({
        message: "Karta turi HUMO yoki UZCARD bo'lishi kerak"
      });
    }

    const month = Number(expiryMonth);
    const year = Number(expiryYear);

    if (
      !Number.isInteger(month) ||
      month < 1 ||
      month > 12 ||
      !/^\d{4}$/.test(expiryYear)
    ) {
      return res.status(400).json({
        message: "Karta amal qilish muddatini to'g'ri kiriting"
      });
    }

    const now = new Date();

    if (
      year < now.getFullYear() ||
      (year === now.getFullYear() && month < now.getMonth() + 1)
    ) {
      return res.status(400).json({
        message: "Kartaning amal qilish muddati tugagan"
      });
    }

    const lastFour = cardNumber.slice(-4);
    const cardToken = `demo_${randomUUID()}`;

    const result = await pool.query(
      `INSERT INTO saved_cards
       (user_id, card_holder, last_four, card_type,
        expiry_month, expiry_year, card_token, is_default)
       VALUES (
         $1, $2, $3, $4, $5, $6, $7,
         NOT EXISTS (
           SELECT 1 FROM saved_cards WHERE user_id = $1
         )
       )
       RETURNING
         id, card_holder, last_four, card_type,
         expiry_month, expiry_year, is_default`,
      [
        req.user.id,
        cardHolder,
        lastFour,
        cardType,
        month,
        year,
        cardToken
      ]
    );

    return res.status(201).json({
      message: "Demo karta muvaffaqiyatli qo'shildi",
      card: result.rows[0],
      demo: true
    });
  } catch (error) {
    console.error("Karta qo'shish xatoligi:", error);
    return res.status(500).json({
      message: "Karta qo'shishda xatolik"
    });
  }
};

// Asosiy kartani belgilash
export const setDefaultCard = async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const card = await client.query(
      `SELECT id
       FROM saved_cards
       WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user.id]
    );

    if (!card.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        message: "Karta topilmadi"
      });
    }

    await client.query(
      `UPDATE saved_cards
       SET is_default = FALSE
       WHERE user_id = $1`,
      [req.user.id]
    );

    await client.query(
      `UPDATE saved_cards
       SET is_default = TRUE
       WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user.id]
    );

    await client.query("COMMIT");

    return res.json({
      message: "Asosiy karta yangilandi"
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Asosiy kartani o'zgartirish xatoligi:", error);

    return res.status(500).json({
      message: "Asosiy kartani o'zgartirib bo'lmadi"
    });
  } finally {
    client.release();
  }
};

// Kartani o'chirish
export const deleteCard = async (req, res) => {
  try {
    const result = await pool.query(
      `DELETE FROM saved_cards
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [req.params.id, req.user.id]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        message: "Karta topilmadi"
      });
    }

    return res.json({
      message: "Karta o'chirildi"
    });
  } catch (error) {
    console.error("Kartani o'chirish xatoligi:", error);
    return res.status(500).json({
      message: "Kartani o'chirishda xatolik"
    });
  }
};
