import { RequestHandler } from "express";
import { readDB, writeDB, sha256 } from "../data/store";

export const getProfile: RequestHandler = (_req, res) => {
  const db = readDB();
  const { user } = db;
  res.json({ id: user.id, name: user.name, email: user.email, activities: user.activities });
};

export const changePassword: RequestHandler = (req, res) => {
  const { currentPassword, newPassword } = req.body as { currentPassword: string; newPassword: string };
  const db = readDB();
  if (sha256(currentPassword) !== db.user.passwordHash) {
    return res.status(400).json({ error: "Current password is incorrect" });
  }
  db.user.passwordHash = sha256(newPassword);
  db.user.activities.unshift({ id: `a-${Date.now()}`, type: "password", message: "Password changed", at: new Date().toISOString() });
  writeDB(db);
  res.json({ success: true });
};
