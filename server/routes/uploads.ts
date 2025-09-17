import { RequestHandler } from "express";
import path from "path";
import fs from "fs";
import { uploadMiddleware } from "./upload";

const uploadsDir = path.resolve(process.cwd(), "public", "uploads");

function safeFilename(name: string) {
  // prevent path traversal
  if (name.includes("/") || name.includes("\\")) throw new Error("Invalid filename");
  return name;
}

export const listUploads: RequestHandler = async (_req, res) => {
  try {
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const files = await fs.promises.readdir(uploadsDir);
    const items = await Promise.all(
      files.map(async (name) => {
        const full = path.join(uploadsDir, name);
        const stat = await fs.promises.stat(full);
        return {
          name,
          url: `/uploads/${name}`,
          size: stat.size,
          modifiedAt: stat.mtime.toISOString(),
          createdAt: stat.birthtime?.toISOString?.() || stat.mtime.toISOString(),
        };
      })
    );
    // newest first
    items.sort((a, b) => new Date(b.modifiedAt).getTime() - new Date(a.modifiedAt).getTime());
    res.json({ items });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to list uploads" });
  }
};

export const getUploadContent: RequestHandler = async (req, res) => {
  try {
    const name = safeFilename(req.params.name);
    const full = path.join(uploadsDir, name);
    if (!fs.existsSync(full)) return res.status(404).json({ error: "Not found" });

    const ext = path.extname(name).toLowerCase();
    const textExts = [
      ".txt",
      ".md",
      ".json",
      ".yaml",
      ".yml",
      ".csv",
      ".xml",
      ".html",
      ".js",
      ".ts",
      ".css",
      ".env",
    ];

    if (!textExts.includes(ext)) {
      return res.status(400).json({ error: "Unsupported file type for inline editing" });
    }

    const content = await fs.promises.readFile(full, "utf-8");
    res.json({ content, name });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to read file" });
  }
};

export const replaceUpload: RequestHandler = async (req, res) => {
  try {
    const name = safeFilename(req.params.name);
    const target = path.join(uploadsDir, name);
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

    // If a file was uploaded via multipart/form-data
    // @ts-ignore
    const file = (req as any).file as Express.Multer.File | undefined;

    if (file) {
      // Move uploaded temp file to target (overwrite)
      const tempPath = file.path;
      await fs.promises.rename(tempPath, target);
      return res.json({ success: true, name });
    }

    // Otherwise expect JSON body with 'content'
    const { content } = req.body as { content?: string };
    if (typeof content !== "string") return res.status(400).json({ error: "No content provided" });
    await fs.promises.writeFile(target, content, "utf-8");
    return res.json({ success: true, name });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to replace file" });
  }
};
