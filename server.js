import express   from "express";
import mysql     from "mysql2/promise";
import cors      from "cors";
import dotenv    from "dotenv";

dotenv.config();

const app  = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// ─── MySQL connection pool ─────────────────────────────────────────────────
const pool = mysql.createPool({
  host:     process.env.DB_HOST     || "localhost",
  port:     process.env.DB_PORT     || 3306,
  user:     process.env.DB_USER     || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME     || "dictionary_app",
  waitForConnections: true,
  connectionLimit:    10,
});

// ─── Auto-create table on startup ─────────────────────────────────────────
async function initDB() {
  const conn = await pool.getConnection();
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS saved_words (
      id         INT AUTO_INCREMENT PRIMARY KEY,
      word       VARCHAR(100)  NOT NULL UNIQUE,
      type       VARCHAR(50)   NOT NULL,
      definition TEXT          NOT NULL,
      example    TEXT          NOT NULL,
      saved_at   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  conn.release();
  console.log("✅ MySQL connected — table ready");
}

// ─── POST /api/save-word ───────────────────────────────────────────────────
app.post("/api/save-word", async (req, res) => {
  const { word, type, definition, example } = req.body;

  if (!word || !definition) {
    return res.status(400).json({ error: "word and definition are required" });
  }

  try {
    // INSERT IGNORE quietly skips duplicates
    const [result] = await pool.execute(
      `INSERT IGNORE INTO saved_words (word, type, definition, example)
       VALUES (?, ?, ?, ?)`,
      [word.trim().toLowerCase(), type || "", definition, example || ""]
    );

    const alreadyExists = result.affectedRows === 0;
    return res.json({
      success: true,
      alreadyExists,
      message: alreadyExists ? "Word already saved." : "Word saved successfully.",
    });
  } catch (err) {
    console.error("DB error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

// ─── GET /api/saved-words ──────────────────────────────────────────────────
app.get("/api/saved-words", async (req, res) => {
  try {
    const [rows] = await pool.execute(
      "SELECT * FROM saved_words ORDER BY saved_at DESC"
    );
    return res.json({ words: rows });
  } catch (err) {
    console.error("DB error:", err);
    return res.status(500).json({ error: "Database error" });
  }
});

// ─── Start ─────────────────────────────────────────────────────────────────
initDB()
  .then(() => app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`)))
  .catch(err => { console.error("Failed to connect to MySQL:", err); process.exit(1); });