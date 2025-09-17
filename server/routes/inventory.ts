import { RequestHandler } from "express";
import { readDB, writeDB, InventoryItem } from "../data/store";

export const listInventory: RequestHandler = (req, res) => {
  const { search = "", status, category, vendorId } = req.query as Record<string,string>;
  const db = readDB();
  const q = search.toLowerCase();
  const items = db.inventory.filter((i) =>
    (!status || i.status === status) &&
    (!category || i.category === category) &&
    (!vendorId || i.vendorId === vendorId) &&
    (!q || i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q))
  );
  res.json({ items });
};

export const bulkInventory: RequestHandler = (req, res) => {
  const { ids, action } = req.body as { ids: string[]; action: "archive" | "activate" | "deactivate" };
  const db = readDB();
  const setStatus = action === "archive" ? "archived" : action === "activate" ? "active" : "inactive";
  db.inventory = db.inventory.map((i) => (ids.includes(i.id) ? { ...i, status: setStatus } : i));
  writeDB(db);
  res.json({ success: true });
};
