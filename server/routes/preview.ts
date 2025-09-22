import { RequestHandler } from "express";
import path from "path";

// Parse an XLSB (or xlsx) file from a URL and return aggregated metrics without touching DB
export const previewXlsb: RequestHandler = async (req, res) => {
  try {
    const url = (req.query && (req.query.url as string)) || process.env.IMPORT_XLSB_URL;

    // load xlsx library once
    const X = await import('xlsx');

    // For safety, remote fetch is disabled by default to avoid large downloads and OOM in the dev container.
    // To allow remote fetch (at your own risk), set environment variable ALLOW_REMOTE_FETCH=true.
    let wb: any = null;
    if (process.env.ALLOW_REMOTE_FETCH === 'true' && url) {
      try {
        const resp = await fetch(url);
        if (resp.ok) {
          const ab = await resp.arrayBuffer();
          wb = X.read(Buffer.from(ab), { type: 'buffer' });
        } else {
          console.warn('Preview: remote fetch failed status', resp.status);
        }
      } catch (err) {
        console.warn('Preview: remote fetch failed, falling back to local', err);
      }
    }

    // Always prefer a local uploaded file (safer)
    if (!wb) {
      const fs = await import('fs/promises');
      const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
      try {
        const files = await fs.readdir(uploadsDir);
        const first = files.find((f) => f.endsWith('.xlsx') || f.endsWith('.xls') || f.endsWith('.xlsb'));
        if (!first) return res.status(400).json({ error: 'No local upload files available to preview (remote fetch disabled)' });
        const buf = await fs.readFile(path.join(uploadsDir, first));
        wb = X.read(buf, { type: 'buffer' });
      } catch (err) {
        console.error('Preview fallback failed', err);
        return res.status(500).json({ error: 'Failed to load preview file' });
      }
    }

    let totalSales = 0;
    const salesEntries: { amount: number; date: string }[] = [];
    const orders: any[] = [];
    const inventory: any[] = [];
    const vendors: any[] = [];

    function findKey(obj: any, candidates: string[]) {
      const keys = Object.keys(obj || {});
      for (const c of candidates) {
        const found = keys.find((k) => k.toLowerCase() === c.toLowerCase());
        if (found) return found;
      }
      for (const k of keys) {
        for (const c of candidates) {
          if (k.toLowerCase().includes(c.toLowerCase())) return k;
        }
      }
      return null;
    }

    for (const sheetName of wb.SheetNames) {
      const ws = wb.Sheets[sheetName];
      const json: any[] = X.utils.sheet_to_json(ws, { defval: null });
      if (!json || !json.length) continue;
      const lower = sheetName.toLowerCase();

      if (lower.includes('sale') || lower.includes('sales')) {
        for (const row of json) {
          const key = findKey(row, ['amount', 'total', 'value']);
          const dateKey = findKey(row, ['date', 'created_at', 'timestamp']);
          if (!key) continue;
          const raw = row[key];
          const num = Number(String(raw || '').replace(/[^0-9.-]/g, '')) || 0;
          totalSales += num;
          const dateVal = dateKey ? row[dateKey] : null;
          const date = dateVal ? new Date(String(dateVal)).toISOString() : new Date().toISOString();
          salesEntries.push({ amount: num, date });
        }
      } else if (lower.includes('order')) {
        for (const row of json) {
          orders.push(row);
        }
      } else if (lower.includes('inventory') || lower.includes('stock')) {
        for (const row of json) inventory.push(row);
      } else if (lower.includes('vendor') || lower.includes('vendors')) {
        for (const row of json) vendors.push(row);
      } else {
        // Guess
        const sample = json[0];
        if (findKey(sample, ['amount', 'total'])) {
          for (const row of json) {
            const key = findKey(row, ['amount', 'total', 'value']);
            const num = key ? Number(String(row[key] || '').replace(/[^0-9.-]/g, '')) || 0 : 0;
            totalSales += num;
            salesEntries.push({ amount: num, date: new Date().toISOString() });
          }
        } else if (findKey(sample, ['sku'])) {
          for (const row of json) inventory.push(row);
        } else if (findKey(sample, ['name'])) {
          for (const row of json) vendors.push(row);
        }
      }
    }

    // Build monthly aggregation
    const months = Array.from({ length: 12 }).map((_, i) => ({ month: i + 1, sales: 0 }));
    for (const s of salesEntries) {
      const d = new Date(s.date);
      const m = d.getMonth();
      months[m].sales += s.amount;
    }

    const annualMap: Record<string, number> = {};
    for (const s of salesEntries) {
      const y = String(new Date(s.date).getFullYear());
      annualMap[y] = (annualMap[y] || 0) + s.amount;
    }
    const annual = Object.keys(annualMap).sort().map((y) => ({ year: y, revenue: annualMap[y] }));

    return res.json({ metrics: { totalSales, orders: orders.length, inventoryItems: inventory.length, vendors: vendors.length }, sales: salesEntries, monthly: months, annual });
  } catch (err: any) {
    console.error('preview import failed', err);
    return res.status(500).json({ error: String(err?.message || err) });
  }
};
