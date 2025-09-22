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

    if (url) {
      wb = await tryLoadFromUrl(url);
    }

    if (!wb) {
      // fallback to local uploads
      const fs = await import('fs/promises');
      const X = await import('xlsx');
      const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
      const files = await fs.readdir(uploadsDir);
      const first = files.find((f) => f.endsWith('.xlsx') || f.endsWith('.xls') || f.endsWith('.xlsb'));
      if (!first) return res.status(400).json({ error: 'No file available' });
      const buf = await fs.readFile(path.join(uploadsDir, first));
      wb = X.read(buf, { type: 'buffer' });
    }

    const X = await import('xlsx');
    const sums: Record<string, number> = {};

    for (const sheetName of wb.SheetNames) {
      const ws = wb.Sheets[sheetName];
      const json: any[] = X.utils.sheet_to_json(ws, { defval: null });
      if (!json || !json.length) continue;
      for (const row of json) {
        for (const key of Object.keys(row)) {
          const val = row[key];
          // Normalize numeric strings with currency symbols
          if (val == null) continue;
          let num: number | null = null;
          if (typeof val === 'number') num = val;
          else if (typeof val === 'string') {
            const cleaned = val.replace(/[^0-9.\-]/g, '');
            if (cleaned !== '' && !Number.isNaN(Number(cleaned))) {
              num = Number(cleaned);
            }
          }
          if (num !== null && !isNaN(num)) {
            const name = key.trim();
            sums[name] = (sums[name] || 0) + num;
          }
        }
      }
    }

    // Convert to array and pick top 4 by absolute total
    const arr = Object.keys(sums).map((k) => ({ name: k, total: sums[k] }));
    arr.sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
    const top = arr.slice(0, 4);

    // Build pie distribution
    const totalSum = top.reduce((s, t) => s + Math.abs(t.total), 0) || 1;
    const pie = top.map((t) => ({ name: t.name, value: Math.abs(t.total), percent: (Math.abs(t.total) / totalSum) * 100 }));

    return res.json({ top, pie });
  } catch (err: any) {
    console.error('top4 failed', err);
    return res.status(500).json({ error: String(err?.message || err) });
  }
};
