import { RequestHandler } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";

const uploadsDir = path.resolve(process.cwd(), "public", "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, unique + ext);
  },
});

export const uploadMiddleware = multer({ storage }).single("file");

import { insertFile, addSale, addOrder, addInventoryItem, addVendor } from "../db";
import XLSX from "xlsx";

export const handleUpload: RequestHandler = async (req, res) => {
  // @ts-ignore multer adds file
  const file = (req as any).file as Express.Multer.File | undefined;
  if (!file) return res.status(400).json({ error: "No file uploaded" });
  const url = `/uploads/${file.filename}`;

  // insert metadata
  let fileId: number | null = null;
  try {
    fileId = await insertFile(file.originalname, file.filename, url, file.size);
  } catch (err) {
    console.error('db insert file failed', err);
  }

  // Try to parse small spreadsheets/csvs (<= 8MB) to extract simple metrics
  const ext = path.extname(file.filename).toLowerCase();
  const tryParse = [".xlsx", ".xls", ".csv"].includes(ext) && file.size <= 8 * 1024 * 1024;
  if (tryParse) {
    try {
      const full = path.join(uploadsDir, file.filename);
      const workbook = XLSX.readFile(full, { cellDates: true });
      for (const sheetName of workbook.SheetNames) {
        const ws = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json<any>(ws, { defval: null });
        if (!Array.isArray(json) || json.length === 0) continue;

        // Heuristics: look for numeric columns named amount/total/price
        const headerKeys = Object.keys(json[0]).map(k => String(k).toLowerCase());
        const amountKey = headerKeys.find(h => /amount|total|price|sale/.test(h));
        const skuKey = headerKeys.find(h => /sku|item|product/.test(h));
        const vendorKey = headerKeys.find(h => /vendor|seller|supplier|company/.test(h));
        const orderIdKey = headerKeys.find(h => /order/.test(h));
        const qtyKey = headerKeys.find(h => /qty|quantity|count/.test(h));

        // If amount column found, sum into sales
        if (amountKey) {
          let sum = 0;
          for (const row of json) {
            const v = Number(row[Object.keys(row).find(k => String(k).toLowerCase() === amountKey)!]);
            if (!isNaN(v)) sum += v;
          }
          if (sum) await addSale(fileId, sum);
        }

        // If order id present, add orders
        if (orderIdKey) {
          for (const row of json) {
            const external = row[Object.keys(row).find(k => String(k).toLowerCase().includes('order'))!];
            const amt = amountKey ? Number(row[Object.keys(row).find(k => String(k).toLowerCase() === amountKey)!]) : null;
            await addOrder(fileId, external ? String(external) : null, isNaN(Number(amt)) ? null : Number(amt));
          }
        }

        // Inventory items
        if (skuKey) {
          for (const row of json) {
            const sku = row[Object.keys(row).find(k => String(k).toLowerCase().includes('sku'))!];
            const qty = qtyKey ? Number(row[Object.keys(row).find(k => String(k).toLowerCase() === qtyKey)!]) : null;
            await addInventoryItem(fileId, sku ? String(sku) : null, isNaN(Number(qty)) ? null : Number(qty));
          }
        }

        // Vendors
        if (vendorKey) {
          for (const row of json) {
            const name = row[Object.keys(row).find(k => String(k).toLowerCase().includes(vendorKey))!];
            if (name) await addVendor(fileId, String(name));
          }
        }
      }
    } catch (err) {
      console.error('parse failed', err);
    }
  }

  res.json({ url, filename: file.originalname, size: file.size });
};
