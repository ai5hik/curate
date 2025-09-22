import { RequestHandler } from "express";
import path from "path";

export const top4: RequestHandler = async (req, res) => {
  try {
    const url = (req.query && (req.query.url as string)) || process.env.IMPORT_XLSB_URL;
    let wb: any = null;

    async function tryLoadFromUrl(u: string) {
      try {
        const resp = await fetch(u);
        if (!resp.ok) return null;
        const ab = await resp.arrayBuffer();
        const X = await import('xlsx');
        return X.read(Buffer.from(ab), { type: 'buffer' });
      } catch (err) {
        return null;
      }
    }

    if (process.env.ALLOW_REMOTE_FETCH === 'true' && url) {
      wb = await tryLoadFromUrl(url);
    }

    if (!wb) {
      // fallback to local uploads
      const fs = await import('fs/promises');
      const X = await import('xlsx');
      const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
      const files = await fs.readdir(uploadsDir);
      const first = files.find((f) => f.endsWith('.xlsx') || f.endsWith('.xls') || f.endsWith('.xlsb'));
      if (!first) return res.status(400).json({ error: 'No file available (remote fetch disabled)' });
      const buf = await fs.readFile(path.join(uploadsDir, first));
      wb = X.read(buf, { type: 'buffer' });
    }

    const X = await import('xlsx');

    // Track per-column stats to detect numeric columns and avoid columns like 'address' that contain numbers
    const colStats: Record<string, { numericCount: number; totalCount: number; sum: number }> = {};

    for (const sheetName of wb.SheetNames) {
      const ws = wb.Sheets[sheetName];
      const json: any[] = X.utils.sheet_to_json(ws, { defval: null });
      if (!json || !json.length) continue;
      for (const row of json) {
        for (const key of Object.keys(row)) {
          const val = row[key];
          if (val == null) {
            // still count as present
            colStats[key] = colStats[key] || { numericCount: 0, totalCount: 0, sum: 0 };
            colStats[key].totalCount += 1;
            continue;
          }

          colStats[key] = colStats[key] || { numericCount: 0, totalCount: 0, sum: 0 };
          colStats[key].totalCount += 1;

          // detect numeric-like values
          let num: number | null = null;
          if (typeof val === 'number') num = val;
          else if (typeof val === 'string') {
            // remove common currency symbols, commas, spaces
            const cleaned = val.replace(/[^0-9.\-]/g, '');
            if (cleaned !== '' && !Number.isNaN(Number(cleaned))) {
              num = Number(cleaned);
            }
          }

          if (num !== null && !isNaN(num)) {
            colStats[key].numericCount += 1;
            colStats[key].sum += num;
          }
        }
      }
    }

    // Blacklist columns that shouldn't be treated as numeric totals even if they contain numbers
    const blacklistRegex = /address|addr|street|city|state|country|zip|postal|phone|email|name|contact/i;

    // Determine candidate numeric columns: require a minimum numeric ratio and a minimum numericCount
    const candidates: { name: string; total: number; numericCount: number; totalCount: number }[] = [];
    for (const key of Object.keys(colStats)) {
      const stats = colStats[key];
      const numericRatio = stats.numericCount / Math.max(1, stats.totalCount);
      // require at least 40% numeric and at least 3 numeric values
      if (stats.numericCount >= 3 && numericRatio >= 0.4 && !blacklistRegex.test(key)) {
        candidates.push({ name: key.trim(), total: stats.sum, numericCount: stats.numericCount, totalCount: stats.totalCount });
      }
    }

    // Sort by absolute total
    candidates.sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
    const top = candidates.slice(0, 4);

    // Build pie distribution
    const totalSum = top.reduce((s, t) => s + Math.abs(t.total), 0) || 1;
    const pie = top.map((t) => ({ name: t.name, value: Math.abs(t.total), percent: (Math.abs(t.total) / totalSum) * 100 }));

    return res.json({ top, pie });
  } catch (err: any) {
    console.error('top4 failed', err);
    return res.status(500).json({ error: String(err?.message || err) });
  }
};
