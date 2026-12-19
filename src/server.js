
import "dotenv/config";
import express from "express";
import cors from "cors";

import pool from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import utilityRoutes from "./routes/utilityRoutes.js";
import cardRoutes from "./routes/cardRoutes.js";

const app = express();

app.use(cors({ origin: "*" }));
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/utilities", utilityRoutes);
app.use("/api/cards", cardRoutes);

app.get("/", (req, res) => {
  res.json({
    message: "Kommunal to'lovlar API ishlayapti!"
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    status: "success",
    message: "Backend server faol"
  });
});

const PORT = process.env.PORT || 8000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`UPay server http://0.0.0.0:${PORT}`);
});

async function checkDatabase() {
  try {
    const result = await pool.query("SELECT NOW()");
    console.log("PostgreSQL bilan aloqa muvaffaqiyatli!");
    console.log("Database vaqti:", result.rows[0].now);
  } catch (error) {
    console.log("Database xatosi:", error.message);
  }
}

checkDatabase();
