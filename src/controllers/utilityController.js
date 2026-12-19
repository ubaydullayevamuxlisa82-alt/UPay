
import pool from "../config/db.js";
import { randomUUID } from "crypto";

// 1. Kommunal xizmatlar ro'yxati
export const getServices = async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM service_types ORDER BY id"
    );

    return res.json(result.rows);
  } catch (error) {
    console.error("Xizmatlarni olish xatoligi:", error);
    return res.status(500).json({
      message: "Xizmatlarni olishda xatolik"
    });
  }
};

// 2. Foydalanuvchining kommunal hisoblari
export const getAccounts = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        ua.*,
        st.name AS service_name,
        st.code AS service_code,
        st.icon AS service_icon
       FROM utility_accounts ua
       JOIN service_types st ON st.id = ua.service_type_id
       WHERE ua.user_id = $1
       ORDER BY ua.created_at DESC`,
      [req.user.id]
    );

    return res.json(result.rows);
  } catch (error) {
    console.error("Hisoblarni olish xatoligi:", error);
    return res.status(500).json({
      message: "Hisoblarni olishda xatolik"
    });
  }
};

// 3. Yangi kommunal hisob qo'shish
export const addAccount = async (req, res) => {
  try {
    const serviceTypeId = Number(req.body.serviceTypeId);
    const accountNumber = String(req.body.accountNumber || "").trim();
    const address = String(req.body.address || "").trim();

    if (
      !Number.isInteger(serviceTypeId) ||
      serviceTypeId < 1 ||
      !accountNumber
    ) {
      return res.status(400).json({
        message: "Hisob ma'lumotlarini to'g'ri kiriting"
      });
    }

    const serviceResult = await pool.query(
      "SELECT id FROM service_types WHERE id = $1",
      [serviceTypeId]
    );

    if (!serviceResult.rowCount) {
      return res.status(404).json({
        message: "Kommunal xizmat turi topilmadi"
      });
    }

    // Demo qarzdorlik
    const demoBalances = {
      1: 85000,
      2: 42000,
      3: 28000,
      4: 65000,
      5: 15000
    };

    const balance = demoBalances[serviceTypeId] ?? 0;

    const result = await pool.query(
      `INSERT INTO utility_accounts
       (user_id, service_type_id, account_number, address, balance)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        req.user.id,
        serviceTypeId,
        accountNumber,
        address || null,
        balance
      ]
    );

    return res.status(201).json({
      message: "Kommunal hisob muvaffaqiyatli qo'shildi",
      account: result.rows[0],
      demo: true
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        message: "Bu hisob raqami allaqachon qo'shilgan"
      });
    }

    console.error("Hisob qo'shish xatoligi:", error);
    return res.status(500).json({
      message: "Hisob qo'shishda xatolik"
    });
  }
};

// 4. Kommunal hisobni o'chirish
export const deleteAccount = async (req, res) => {
  try {
    const accountId = Number(req.params.id);

    if (!Number.isInteger(accountId) || accountId < 1) {
      return res.status(400).json({
        message: "Hisob ID noto'g'ri"
      });
    }

    const result = await pool.query(
      `DELETE FROM utility_accounts
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [accountId, req.user.id]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        message: "Kommunal hisob topilmadi"
      });
    }

    return res.json({
      message: "Hisob o'chirildi"
    });
  } catch (error) {
    if (error.code === "23503") {
      return res.status(409).json({
        message: "To'lovlar tarixi mavjud hisobni o'chirib bo'lmaydi"
      });
    }

    console.error("Hisobni o'chirish xatoligi:", error);
    return res.status(500).json({
      message: "Hisobni o'chirishda xatolik"
    });
  }
};

// 5. Karta orqali demo to'lov qilish
export const makePayment = async (req, res) => {
  let client;
  let transactionStarted = false;

  try {
    const accountId = Number(req.params.id);
    const amount = Number(req.body.amount);
    const cardId = Number(req.body.cardId);

    if (
      !Number.isInteger(accountId) ||
      accountId < 1 ||
      !Number.isInteger(cardId) ||
      cardId < 1 ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      Math.round(amount * 100) !== amount * 100
    ) {
      return res.status(400).json({
        message: "To'lov ma'lumotlari noto'g'ri"
      });
    }

    client = await pool.connect();

    await client.query("BEGIN");
    transactionStarted = true;

    // Hisobni tekshirish va bloklash
    const accountResult = await client.query(
      `SELECT *
       FROM utility_accounts
       WHERE id = $1 AND user_id = $2
       FOR UPDATE`,
      [accountId, req.user.id]
    );

    if (!accountResult.rowCount) {
      throw Object.assign(
        new Error("Kommunal hisob topilmadi"),
        { status: 404 }
      );
    }

    // Karta foydalanuvchiga tegishliligini tekshirish
    const cardResult = await client.query(
      `SELECT id, card_type, last_four
       FROM saved_cards
       WHERE id = $1 AND user_id = $2`,
      [cardId, req.user.id]
    );

    if (!cardResult.rowCount) {
      throw Object.assign(
        new Error("Tanlangan karta topilmadi"),
        { status: 404 }
      );
    }

    const account = accountResult.rows[0];
    const card = cardResult.rows[0];

    if (amount > Number(account.balance)) {
      throw Object.assign(
        new Error("To'lov summasi qarzdorlikdan ko'p"),
        { status: 400 }
      );
    }

    const newBalance = Number(
      (Number(account.balance) - amount).toFixed(2)
    );

    const transactionRef = randomUUID();

    // Qarzdorlikni yangilash
    await client.query(
      `UPDATE utility_accounts
       SET balance = $1
       WHERE id = $2 AND user_id = $3`,
      [newBalance, accountId, req.user.id]
    );

    // To'lov tarixiga yozish
    const paymentResult = await client.query(
      `INSERT INTO payments
       (
         user_id,
         utility_account_id,
         amount,
         status,
         transaction_ref,
         card_id
       )
       VALUES ($1, $2, $3, 'success', $4, $5)
       RETURNING *`,
      [
        req.user.id,
        accountId,
        amount,
        transactionRef,
        cardId
      ]
    );

    await client.query("COMMIT");
    transactionStarted = false;

    return res.status(201).json({
      message: "Demo to'lov muvaffaqiyatli amalga oshirildi",
      payment: {
        ...paymentResult.rows[0],
        card_type: card.card_type,
        card_last_four: card.last_four
      },
      remainingBalance: newBalance,
      demo: true
    });
  } catch (error) {
    if (client && transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Rollback xatoligi:", rollbackError);
      }
    }

    console.error("To'lov xatoligi:", error);

    return res.status(error.status || 500).json({
      message: error.status
        ? error.message
        : "To'lovni amalga oshirishda xatolik"
    });
  } finally {
    if (client) {
      client.release();
    }
  }
};

// 6. To'lovlar tarixi
export const getPayments = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        p.*,
        st.name AS service_name,
        ua.account_number,
        sc.card_type,
        sc.last_four AS card_last_four
       FROM payments p
       JOIN utility_accounts ua
         ON ua.id = p.utility_account_id
       JOIN service_types st
         ON st.id = ua.service_type_id
       LEFT JOIN saved_cards sc
         ON sc.id = p.card_id
       WHERE p.user_id = $1
       ORDER BY p.created_at DESC`,
      [req.user.id]
    );

    return res.json(result.rows);
  } catch (error) {
    console.error("To'lovlar tarixini olish xatoligi:", error);
    return res.status(500).json({
      message: "To'lovlar tarixini olishda xatolik"
    });
  }
};
