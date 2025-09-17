import path from "path";
import fs from "fs";
import XLSX from "xlsx";
import { RequestHandler } from "express";

const uploadsDir = path.resolve(process.cwd(), "public", "uploads");

function isNumber(v: any) {
  return typeof v === "number" && !Number.isNaN(v) && Number.isFinite(v);
}

function normalizeHeader(h: any) {
  return String(h ?? "").trim().toLowerCase();
}

export const getDashboardMetrics: RequestHandler = async (_req, res) => {
  try {
    if (!fs.existsSync(uploadsDir)) return res.json({ totalSales: 0, orders: 0, inventoryItems: 0, vendors: 0 });
    const files = await fs.promises.readdir(uploadsDir);
    if (files.length === 0) return res.json({ totalSales: 0, orders: 0, inventoryItems: 0, vendors: 0 });

    // read stats for the last two modified files
    const stats = await Promise.all(
      files.map(async (name) => {
        const full = path.join(uploadsDir, name);
        const stat = await fs.promises.stat(full);
        return { name, mtime: stat.mtime.getTime(), full };
      }),
    );

    stats.sort((a, b) => b.mtime - a.mtime);
    const lastTwo = stats.slice(0, 2);

    let totalSales = 0;
    const orderIds = new Set<string>();
    const inventoryIds = new Set<string>();
    const vendors = new Set<string>();

    const salesHeaderRegex = /(sales|amount|total|price|revenue)/i;
    const orderHeaderRegex = /(order[_ -]?id|orderid|order)/i;
    const inventoryHeaderRegex = /(sku|product[_ -]?id|item[_ -]?id|sku_code|barcode|product)/i;
    const vendorHeaderRegex = /(vendor|supplier|company|vendor[_ -]?name)/i;

    for (const f of lastTwo) {
      try {
        const ext = path.extname(f.name).toLowerCase();
        if (![".xlsx", ".xls", ".csv"].includes(ext)) continue;

        const wb = XLSX.readFile(f.full, { cellDates: true });
        for (const sheetName of wb.SheetNames) {
          const sheet = wb.Sheets[sheetName];
          const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });
          if (!rows || rows.length === 0) continue;

          const headers = rows[0].map(normalizeHeader);

          // detect columns
          const salesCols: number[] = [];
          const orderCols: number[] = [];
          const inventoryCols: number[] = [];
          const vendorCols: number[] = [];

          headers.forEach((h, idx) => {
            if (salesHeaderRegex.test(h)) salesCols.push(idx);
            if (orderHeaderRegex.test(h)) orderCols.push(idx);
            if (inventoryHeaderRegex.test(h)) inventoryCols.push(idx);
            if (vendorHeaderRegex.test(h)) vendorCols.push(idx);
          });

          // fallback heuristics: if there are numeric columns and no sales header, pick numeric columns named value, amount, price
          if (salesCols.length === 0) {
            headers.forEach((h, idx) => {
              if (/(value|amt|amount|price)/.test(h)) salesCols.push(idx);
            });
          }

          // iterate rows
          for (let r = 1; r < rows.length; r++) {
            const row = rows[r];
            if (!row) continue;

            // sales
            for (const c of salesCols) {
              const v = row[c];
              if (isNumber(v)) totalSales += v;
              else if (typeof v === "string") {
                const parsed = parseFloat(v.replace(/[^0-9.-]+/g, ""));
                if (!Number.isNaN(parsed)) totalSales += parsed;
              }
            }

            // orders
            for (const c of orderCols) {
              const v = row[c];
              if (v == null) continue;
              orderIds.add(String(v));
            }

            // inventory
            for (const c of inventoryCols) {
              const v = row[c];
              if (v == null) continue;
              inventoryIds.add(String(v));
            }

            // vendors
            for (const c of vendorCols) {
              const v = row[c];
              if (v == null) continue;
              vendors.add(String(v));
            }

            // If no explicit order/inventory columns found, heuristics:
            if (orderCols.length === 0) {
              // try find any column that looks like an order code (INV-, ORD-)
              for (let c = 0; c < row.length; c++) {
                const val = row[c];
                if (typeof val === "string" && /\b(inv|ord|order)[-_\d]/i.test(val)) orderIds.add(val);
              }
            }
          }
        }
      } catch (err) {
        console.error("Failed parsing file", f.name, err);
      }
    }

    res.json({
      totalSales,
      orders: orderIds.size,
      inventoryItems: inventoryIds.size,
      vendors: vendors.size,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to compute metrics" });
  }
};
