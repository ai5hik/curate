import { RequestHandler } from "express";
import { readDB } from "../data/store";

export const listVendors: RequestHandler = (req, res) => {
  const { search = "" } = req.query as Record<string,string>;
  const db = readDB();
  const q = search.toLowerCase();
  const items = db.vendors.filter((v) => !q || v.name.toLowerCase().includes(q));
  res.json({ items });
};
