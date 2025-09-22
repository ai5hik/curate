import { RequestHandler } from "express";
import { RequestHandler } from "express";
import { listInventoryDB } from "../db";

export const listInventory: RequestHandler = async (req, res) => {
  const { search = "", status, category, vendorId } = req.query as Record<string,string>;
  try {
    const items = await listInventoryDB(search, status, category, vendorId);
    res.json({ items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ items: [] });
  }
};

export const bulkInventory: RequestHandler = (req, res) => {
  // bulk actions are no-op for DB-driven inventory for now
  res.json({ success: true });
};
