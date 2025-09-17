import { RequestHandler } from "express";
import { readDB, writeDB } from "../data/store";

export const listOrders: RequestHandler = (req, res) => {
  const { search = "", status } = req.query as Record<string,string>;
  const db = readDB();
  const q = search.toLowerCase();
  const items = db.orders.filter((o) =>
    (!status || o.status === status) &&
    (!q || o.id.toLowerCase().includes(q) || o.customer.toLowerCase().includes(q))
  );
  res.json({ items });
};

export const fulfillOrder: RequestHandler = (req, res) => {
  const { id } = req.params;
  const db = readDB();
  db.orders = db.orders.map((o) => (o.id === id ? { ...o, status: "fulfilled" } : o));
  writeDB(db);
  res.json({ success: true });
};

export const cancelOrder: RequestHandler = (req, res) => {
  const { id } = req.params;
  const db = readDB();
  db.orders = db.orders.map((o) => (o.id === id ? { ...o, status: "cancelled" } : o));
  writeDB(db);
  res.json({ success: true });
};
