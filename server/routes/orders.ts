import { RequestHandler } from "express";
import { RequestHandler } from "express";
import { listOrdersDB, updateOrderStatus } from "../db";

export const listOrders: RequestHandler = async (req, res) => {
  const { search = "", status } = req.query as Record<string,string>;
  try {
    const items = await listOrdersDB(search, status === 'all' ? undefined : status);
    res.json({ items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ items: [] });
  }
};

export const fulfillOrder: RequestHandler = async (req, res) => {
  const { id } = req.params;
  try {
    const ok = await updateOrderStatus(id, 'fulfilled');
    res.json({ success: !!ok });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false });
  }
};

export const cancelOrder: RequestHandler = async (req, res) => {
  const { id } = req.params;
  try {
    const ok = await updateOrderStatus(id, 'cancelled');
    res.json({ success: !!ok });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false });
  }
};
