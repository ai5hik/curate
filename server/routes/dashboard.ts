import path from "path";
import fs from "fs";
import { RequestHandler } from "express";

const uploadsDir = path.resolve(process.cwd(), "public", "uploads");

import { getMetrics } from "../db";

export const getDashboardMetrics: RequestHandler = async (_req, res) => {
  try {
    const metrics = await getMetrics();
    res.json(metrics);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to compute metrics" });
  }
};
