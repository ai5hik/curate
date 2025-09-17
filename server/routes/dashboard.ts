import path from "path";
import fs from "fs";
import { RequestHandler } from "express";

const uploadsDir = path.resolve(process.cwd(), "public", "uploads");

export const getDashboardMetrics: RequestHandler = async (_req, res) => {
  try {
    if (!fs.existsSync(uploadsDir)) return res.json({ totalSales: 0, orders: 0, inventoryItems: 0, vendors: 0 });
    const files = await fs.promises.readdir(uploadsDir);
    if (files.length === 0) return res.json({ totalSales: 0, orders: 0, inventoryItems: 0, vendors: 0 });

    // Fast, non-parsing metrics: count files and sum sizes
    let totalSize = 0;
    for (const name of files) {
      try {
        const st = await fs.promises.stat(path.join(uploadsDir, name));
        totalSize += st.size;
      } catch (err) {
        // ignore
      }
    }

    return res.json({
      totalSales: 0,
      orders: 0,
      inventoryItems: files.length,
      vendors: 0,
      files: files.slice(-2).reverse(),
      totalBytes: totalSize,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to compute metrics" });
  }
};
