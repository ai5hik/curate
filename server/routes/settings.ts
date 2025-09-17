import { RequestHandler } from "express";
import { readDB, writeDB } from "../data/store";

export const getPreferences: RequestHandler = (_req, res) => {
  const db = readDB();
  res.json(db.preferences);
};

export const updatePreferences: RequestHandler = (req, res) => {
  const db = readDB();
  db.preferences = { ...db.preferences, ...req.body };
  writeDB(db);
  res.json(db.preferences);
};

export const getRoles: RequestHandler = (_req, res) => {
  const db = readDB();
  res.json(db.roles);
};

export const updateRoles: RequestHandler = (req, res) => {
  const db = readDB();
  db.roles = req.body;
  writeDB(db);
  res.json(db.roles);
};
