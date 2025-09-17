import { RequestHandler } from "express";
import { readDB } from "../data/store";

export const runReport: RequestHandler = (req, res) => {
  const { from, to, type = "sales" } = req.body as { from?: string; to?: string; type?: string };
  const db = readDB();
  const fromD = from ? new Date(from) : new Date("1970-01-01");
  const toD = to ? new Date(to) : new Date("2999-12-31");
  const orders = db.orders.filter((o) => {
    const d = new Date(o.date);
    return d >= fromD && d <= toD && (type === "sales" ? true : true);
  });
  const total = orders.reduce((s, o) => s + o.total, 0);
  const byMonth: Record<string, number> = {};
  for (const o of orders) {
    const k = o.date.slice(0,7);
    byMonth[k] = (byMonth[k] || 0) + o.total;
  }
  res.json({ total, count: orders.length, byMonth });
};
