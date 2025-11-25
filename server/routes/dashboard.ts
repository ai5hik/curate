import path from "path";
import fs from "fs";
import path from "path";
import { RequestHandler } from "express";
import { getMetrics } from "../db";

const uploadsDir = path.resolve(process.cwd(), "public", "uploads");

export const getDashboardMetrics: RequestHandler = async (_req, res) => {
  try {
    const metrics = await getMetrics();
    res.json(metrics);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to compute metrics" });
  }
};
