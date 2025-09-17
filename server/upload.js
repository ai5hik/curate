import express from "express";
import multer from "multer";
import path from "path";
import pool from "./db.js";

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, "uploads/"),
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname))
});

const upload = multer({ storage });

// Upload + Save in DB
router.post("/", upload.single("file"), async (req, res) => {
  try {
    const { filename } = req.file;

    // Insert into MySQL
    await pool.query("INSERT INTO files (filename, filepath) VALUES (?, ?)", [
      filename,
      `/uploads/${filename}`
    ]);

    res.json({ filename, filepath: `/uploads/${filename}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "File upload failed" });
  }
});

export default router;
