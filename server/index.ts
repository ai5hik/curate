import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import { handleDemo } from "./routes/demo";
import { listInventory, bulkInventory } from "./routes/inventory";
import { listOrders, fulfillOrder, cancelOrder } from "./routes/orders";
import { listVendors } from "./routes/vendors";
import { runReport } from "./routes/reports";
import { getPreferences, updatePreferences, getRoles, updateRoles } from "./routes/settings";
import { getProfile, changePassword } from "./routes/profile";
import { handleUpload, uploadMiddleware } from "./routes/upload";
import { listUploads, getUploadContent, replaceUpload } from "./routes/uploads";
import { getDashboardMetrics } from "./routes/dashboard";
import { importXlsb } from "./routes/import";
import { listSales } from "./routes/sales";
import { previewXlsb } from "./routes/preview";
import { top4 } from "./routes/top4";

export function createServer() {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'public', 'uploads')));

  // Example API routes
  app.get("/api/ping", (_req, res) => {
    const ping = process.env.PING_MESSAGE ?? "ping";
    res.json({ message: ping });
  });

  app.get("/api/demo", handleDemo);

  // Inventory
  app.get('/api/inventory', listInventory);
  app.post('/api/inventory/bulk', bulkInventory);

  // Orders
  app.get('/api/orders', listOrders);
  app.post('/api/orders/:id/fulfill', fulfillOrder);
  app.post('/api/orders/:id/cancel', cancelOrder);

  // Vendors
  app.get('/api/vendors', listVendors);

  // Reports
  app.post('/api/reports/run', runReport);

  // Settings
  app.get('/api/settings/preferences', getPreferences);
  app.put('/api/settings/preferences', updatePreferences);
  app.get('/api/settings/roles', getRoles);
  app.put('/api/settings/roles', updateRoles);

  // Profile
  app.get('/api/profile', getProfile);
  app.post('/api/profile/password', changePassword);

  // Upload
  app.post('/api/upload', uploadMiddleware, handleUpload);
  app.get('/api/uploads', listUploads);
  app.get('/api/uploads/:name/content', getUploadContent);
  app.put('/api/uploads/:name', uploadMiddleware, replaceUpload);

  // Dashboard metrics (derived from last two uploads)
  app.get('/api/dashboard-metrics', getDashboardMetrics);

  // Sales list
  app.get('/api/sales', listSales);

  // Preview XLSB (parse file on the fly and return aggregated data without DB writes)
  app.get('/api/preview-xlsb', previewXlsb);

  // Top 4 numeric parameters for KPIs
  app.get('/api/top4', top4);

  // XLSB import (download XLSB, parse and upsert into DB)
  app.post('/api/import-xlsb', express.json(), importXlsb);

  return app;
}
