import pool from "./db.js";

async function testConnection() {
  try {
    const [rows] = await pool.query("SELECT NOW() AS currentTime");
    console.log("✅ DB connected! Current time:", rows[0].currentTime);
  } catch (err) {
    console.error("❌ DB connection failed:", err.message);
  }
}

testConnection();
