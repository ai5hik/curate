import { RequestHandler } from "express";
import { RequestHandler } from "express";
import { listVendorsDB } from "../db";

export const listVendors: RequestHandler = async (req, res) => {
  const { search = "" } = req.query as Record<string,string>;
  try {
    const items = await listVendorsDB(search);
    res.json({ items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ items: [] });
  }
};
