import fs from "fs";
import path from "path";
import crypto from "crypto";

export type InventoryItem = { id: string; name: string; sku: string; category: string; stock: number; status: "active" | "inactive" | "archived"; vendorId: string };
export type Order = { id: string; date: string; customer: string; status: "pending" | "fulfilled" | "cancelled"; total: number };
export type Vendor = { id: string; name: string; rating: number; email: string; phone: string; contracts: { id: string; title: string; start: string; end: string }[] };
export type Preferences = { theme: "light" | "dark"; notifications: boolean };
export type Role = { name: string; permissions: string[] };
export type Activity = { id: string; type: string; message: string; at: string };
export type User = { id: string; name: string; email: string; passwordHash: string; activities: Activity[] };

export type DB = {
  inventory: InventoryItem[];
  orders: Order[];
  vendors: Vendor[];
  preferences: Preferences;
  roles: Role[];
  user: User;
};

const dataDir = path.resolve(process.cwd(), "server", "data");
const dbFile = path.join(dataDir, "db.json");

function ensure() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(dbFile)) {
    const seed: DB = seedData();
    fs.writeFileSync(dbFile, JSON.stringify(seed, null, 2));
  }
}

export function readDB(): DB {
  ensure();
  const raw = fs.readFileSync(dbFile, "utf-8");
  return JSON.parse(raw) as DB;
}

export function writeDB(db: DB) {
  ensure();
  fs.writeFileSync(dbFile, JSON.stringify(db, null, 2));
}

export function sha256(input: string) {
  return crypto.createHash("sha256").update(input).digest("hex");
}

function seedData(): DB {
  const vendors: Vendor[] = [
    { id: "v1", name: "Acme Co.", rating: 4.6, email: "sales@acme.com", phone: "+1-555-1111", contracts: [ { id: "c1", title: "2024 Supply", start: "2024-01-01", end: "2024-12-31" } ] },
    { id: "v2", name: "Globex", rating: 4.2, email: "hello@globex.com", phone: "+1-555-2222", contracts: [ { id: "c2", title: "Preferred Vendor", start: "2023-01-01", end: "2025-12-31" } ] },
  ];
  const inventory: InventoryItem[] = Array.from({ length: 24 }, (_, i) => ({
    id: `sku-${1000 + i}`,
    name: `Item ${i + 1}`,
    sku: `SKU-${1000 + i}`,
    category: i % 3 === 0 ? "Hardware" : i % 3 === 1 ? "Software" : "Accessories",
    stock: Math.floor(Math.random() * 500),
    status: i % 5 === 0 ? "inactive" : "active",
    vendorId: i % 2 === 0 ? "v1" : "v2",
  }));
  const orders: Order[] = Array.from({ length: 40 }, (_, i) => ({
    id: `INV-${2000 + i}`,
    date: new Date(2024, Math.floor(Math.random() * 12), Math.floor(Math.random() * 28) + 1).toISOString().slice(0,10),
    customer: ["Acme Co.", "Globex", "Soylent", "Initech"][i % 4],
    status: (['pending','fulfilled','cancelled'] as const)[i % 3],
    total: Math.floor(Math.random() * 5000) + 500,
  }));
  const user: User = {
    id: "u1",
    name: "Aishik",
    email: "aishik@example.com",
    passwordHash: sha256("changeme"),
    activities: [{ id: "a1", type: "login", message: "Logged in", at: new Date().toISOString() }],
  };
  const preferences: Preferences = { theme: "light", notifications: true };
  const roles: Role[] = [ { name: "admin", permissions: ["inventory:write","orders:fulfill","settings:write"] } ];
  return { inventory, orders, vendors, preferences, roles, user };
}
