import { RequestHandler } from "express";
import path from "path";

import { insertFile, addSale, addOrder, addInventoryItem, addVendor } from "../db";

// Heuristic helpers
function findKey(obj: any, candidates: string[]) {
  const keys = Object.keys(obj || {});
  for (const c of candidates) {
    const found = keys.find((k) => k.toLowerCase() === c.toLowerCase());
    if (found) return found;
  }
  // fallback: partial match
  for (const k of keys) {
    for (const c of candidates) {
      if (k.toLowerCase().includes(c.toLowerCase())) return k;
    }
  }
  return null;
}

export const importXlsb: RequestHandler = async (req, res) => {
  try {
    const url = (req.body && req.body.url) || process.env.IMPORT_XLSB_URL;
    if (!url) return res.status(400).json({ error: "No URL provided for import" });

    const resp = await fetch(url);
    if (!resp.ok) return res.status(400).json({ error: `Failed to download file: ${resp.status}` });

    const ab = await resp.arrayBuffer();
    const size = ab.byteLength;
    const origName = path.basename(new URL(url).pathname || "Consolidated.xlsb");

    // Insert a file record for this import
    const fileId = await insertFile(origName, origName, url, size);

    // Dynamically import xlsx
    const X = await import("xlsx");
    const wb = X.read(Buffer.from(ab), { type: "buffer" });

    const results: Record<string, number> = {};

    for (const sheetName of wb.SheetNames) {
      const ws = wb.Sheets[sheetName];
      const json: any[] = X.utils.sheet_to_json(ws, { defval: null });
      if (!json || !json.length) continue;

      const lower = sheetName.toLowerCase();

      if (lower.includes("sale") || lower.includes("sales")) {
        let count = 0;
        for (const row of json) {
          const key = findKey(row, ["amount", "total", "sale", "value"]);
          if (!key) continue;
          const raw = row[key];
          const num = Number(String(raw).toString().replace(/[^0-9.-]/g, "")) || 0;
          if (isNaN(num)) continue;
          await addSale(fileId, num);
          count++;
        }
        results["sales"] = (results["sales"] || 0) + count;
      } else if (lower.includes("order")) {
        let count = 0;
        for (const row of json) {
          const idKey = findKey(row, ["orderid", "id", "external_id", "order_id"]);
          const amtKey = findKey(row, ["amount", "total", "value"]);
          const external = idKey ? String(row[idKey]) : null;
          const raw = amtKey ? row[amtKey] : null;
          const num = Number(String(raw || "").replace(/[^0-9.-]/g, "")) || null;
          await addOrder(fileId, external, num);
          count++;
        }
        results["orders"] = (results["orders"] || 0) + count;
      } else if (lower.includes("inventory") || lower.includes("stock")) {
        let count = 0;
        for (const row of json) {
          const skuKey = findKey(row, ["sku", "item", "sku_code", "product"]);
          const qtyKey = findKey(row, ["qty", "quantity", "stock", "amount"]);
          const sku = skuKey ? String(row[skuKey]) : null;
          const qty = qtyKey ? Number(String(row[qtyKey]).replace(/[^0-9.-]/g, "")) || null : null;
          await addInventoryItem(fileId, sku, qty);
          count++;
        }
        results["inventory"] = (results["inventory"] || 0) + count;
      } else if (lower.includes("vendor") || lower.includes("vendors")) {
        let count = 0;
        for (const row of json) {
          const nameKey = findKey(row, ["name", "vendor", "company"]);
          const name = nameKey ? String(row[nameKey]) : null;
          if (!name) continue;
          await addVendor(fileId, name);
          count++;
        }
        results["vendors"] = (results["vendors"] || 0) + count;
      } else {
        // Try to guess: if sheet has 'amount' column -> sales, 'sku' -> inventory, 'name' -> vendors
        const sample = json[0];
        if (findKey(sample, ["amount", "total"])) {
          let count = 0;
          for (const row of json) {
            const key = findKey(row, ["amount", "total", "value"]);
            const num = key ? Number(String(row[key]).replace(/[^0-9.-]/g, "")) || 0 : 0;
            await addSale(fileId, num);
            count++;
          }
          results["sales"] = (results["sales"] || 0) + count;
        } else if (findKey(sample, ["sku"])) {
          let count = 0;
          for (const row of json) {
            const skuKey = findKey(row, ["sku", "item"]);
            const qtyKey = findKey(row, ["qty", "quantity"]);
            const sku = skuKey ? String(row[skuKey]) : null;
            const qty = qtyKey ? Number(String(row[qtyKey]).replace(/[^0-9.-]/g, "")) || null : null;
            await addInventoryItem(fileId, sku, qty);
            count++;
          }
          results["inventory"] = (results["inventory"] || 0) + count;
        } else if (findKey(sample, ["name"])) {
          let count = 0;
          for (const row of json) {
            const nameKey = findKey(row, ["name", "vendor", "company"]);
            const name = nameKey ? String(row[nameKey]) : null;
            if (!name) continue;
            await addVendor(fileId, name);
            count++;
          }
          results["vendors"] = (results["vendors"] || 0) + count;
        }
      }
    }

    return res.json({ ok: true, fileId, results });
  } catch (err: any) {
    console.error("Import failed:", err);
    return res.status(500).json({ error: String(err?.message || err) });
  }
};
