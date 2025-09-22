import { RequestHandler } from "express";
import { listSalesDB } from "../db";

export const listSales: RequestHandler = async (req, res) => {
  try {
    const { limit = '1000' } = req.query as Record<string,string>;
    const rows = await listSalesDB(Number(limit));
    res.json({ items: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ items: [] });
  }
};
