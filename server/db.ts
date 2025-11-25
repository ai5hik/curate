import dotenv from "dotenv";
import mysql from "mysql2/promise";

dotenv.config();

const {
  DB_HOST = "localhost",
  DB_PORT = "3306",
  DB_USER = "root",
  DB_PASS = "",
  DB_NAME = "builder_db",
} = process.env;

let pool: mysql.Pool | null = null;
let dbAvailable = false; // start false until a successful connection is established

export async function getPool() {
  if (pool) return pool;
  try {
    pool = mysql.createPool({
      host: DB_HOST,
      port: Number(DB_PORT || 3306),
      user: DB_USER,
      password: DB_PASS,
      database: DB_NAME,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });

    // Ensure schema exists
    await ensureSchema(pool);

    dbAvailable = true;
    return pool;
  } catch (err) {
    console.error("Could not connect to MySQL - continuing without DB:", err);
    dbAvailable = false;
    pool = null;
    return null;
  }
}

async function ensureSchema(p: mysql.Pool) {
  const conn = await p.getConnection();
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS files (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        original_name VARCHAR(1024) NOT NULL,
        stored_name VARCHAR(1024) NOT NULL,
        url VARCHAR(2048) NOT NULL,
        size BIGINT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS sales (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        file_id BIGINT NULL,
        amount DECIMAL(18,2) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE SET NULL
      );
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        file_id BIGINT NULL,
        external_id VARCHAR(255) NULL,
        amount DECIMAL(18,2) NULL,
        customer VARCHAR(1024) NULL,
        status VARCHAR(50) DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE SET NULL
      );
    `);
    // Ensure columns exist for older schemas
    try {
      await conn.query(
        `ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer VARCHAR(1024) NULL`,
      );
    } catch (e) {}
    try {
      await conn.query(
        `ALTER TABLE orders ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'pending'`,
      );
    } catch (e) {}

    await conn.query(`
      CREATE TABLE IF NOT EXISTS inventory_items (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        file_id BIGINT NULL,
        sku VARCHAR(255) NULL,
        qty INT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE SET NULL
      );
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS vendors (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        file_id BIGINT NULL,
        name VARCHAR(1024) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (file_id) REFERENCES files(id) ON DELETE SET NULL
      );
    `);
  } finally {
    conn.release();
  }
}

export async function insertFile(
  originalName: string,
  storedName: string,
  url: string,
  size: number,
) {
  if (!dbAvailable) return null;
  const p = await getPool();
  if (!p) return null;
  const [res] = await p.query<mysql.ResultSetHeader>(
    `INSERT INTO files (original_name, stored_name, url, size) VALUES (?, ?, ?, ?)`,
    [originalName, storedName, url, size],
  );
  // @ts-ignore
  return (res as any).insertId as number;
}

export async function addSale(fileId: number | null, amount: number) {
  if (!dbAvailable) return;
  const p = await getPool();
  if (!p) return;
  await p.query(`INSERT INTO sales (file_id, amount) VALUES (?, ?);`, [
    fileId,
    amount,
  ]);
}

export async function addOrder(
  fileId: number | null,
  externalId: string | null,
  amount: number | null,
  customer: string | null = null,
) {
  if (!dbAvailable) return;
  const p = await getPool();
  if (!p) return;
  await p.query(
    `INSERT INTO orders (file_id, external_id, amount, customer) VALUES (?, ?, ?, ?);`,
    [fileId, externalId, amount, customer],
  );
}

export async function updateOrderStatus(
  orderIdentifier: string,
  status: string,
) {
  if (!dbAvailable) return false;
  const p = await getPool();
  if (!p) return false;
  // try update by external_id first, then by id numeric
  const [res] = await p.query(
    `UPDATE orders SET status = ? WHERE external_id = ?`,
    [status, orderIdentifier],
  );
  // @ts-ignore
  if ((res as any).affectedRows && (res as any).affectedRows > 0) return true;
  // try by numeric id
  const idNum = Number(orderIdentifier);
  if (!isNaN(idNum)) {
    const [r2] = await p.query(`UPDATE orders SET status = ? WHERE id = ?`, [
      status,
      idNum,
    ]);
    // @ts-ignore
    return (r2 as any).affectedRows > 0;
  }
  return false;
}

export async function listOrdersDB(search?: string, status?: string) {
  if (!dbAvailable) return [];
  const p = await getPool();
  if (!p) return [];
  let sql = `SELECT id, file_id, external_id, amount, customer, status, created_at FROM orders`;
  const params: any[] = [];
  const clauses: string[] = [];
  if (status) {
    clauses.push(`status = ?`);
    params.push(status);
  }
  if (search) {
    clauses.push(`(external_id LIKE ? OR customer LIKE ? or id LIKE ?)`);
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (clauses.length) sql += ` WHERE ` + clauses.join(" AND ");
  sql += ` ORDER BY created_at DESC LIMIT 1000`;
  const [rows] = await p.query<any[]>(sql, params);
  return rows.map((r) => ({
    id: r.external_id || String(r.id),
    date: r.created_at,
    customer: r.customer || "",
    status: r.status || "pending",
    total: Number(r.amount || 0),
  }));
}

export async function listInventoryDB(
  search?: string,
  status?: string,
  category?: string,
  vendorId?: string,
) {
  if (!dbAvailable) return [];
  const p = await getPool();
  if (!p) return [];
  let sql = `SELECT id, file_id, sku, qty, created_at FROM inventory_items`;
  const params: any[] = [];
  const clauses: string[] = [];
  if (search) {
    clauses.push(`(sku LIKE ?)`);
    params.push(`%${search}%`);
  }
  if (clauses.length) sql += ` WHERE ` + clauses.join(" AND ");
  sql += ` ORDER BY id DESC LIMIT 1000`;
  const [rows] = await p.query<any[]>(sql, params);
  return rows.map((r) => ({
    id: String(r.id),
    name: r.sku || "",
    sku: r.sku || "",
    category: "",
    stock: Number(r.qty || 0),
    status: "active",
    vendorId: "",
  }));
}

export async function listVendorsDB(search?: string) {
  if (!dbAvailable) return [];
  const p = await getPool();
  if (!p) return [];
  let sql = `SELECT id, file_id, name, created_at FROM vendors`;
  const params: any[] = [];
  if (search) {
    sql += ` WHERE name LIKE ?`;
    params.push(`%${search}%`);
  }
  sql += ` ORDER BY name LIMIT 1000`;
  const [rows] = await p.query<any[]>(sql, params);
  return rows.map((r) => ({ id: String(r.id), name: r.name }));
}

export async function listSalesDB(limit = 1000) {
  if (!dbAvailable) return [];
  const p = await getPool();
  if (!p) return [];
  const [rows] = await p.query<any[]>(
    `SELECT id, file_id, amount, created_at FROM sales ORDER BY created_at DESC LIMIT ?`,
    [Number(limit)],
  );
  return rows.map((r) => ({
    id: String(r.id),
    amount: Number(r.amount || 0),
    date: r.created_at,
  }));
}

export async function addInventoryItem(
  fileId: number | null,
  sku: string | null,
  qty: number | null,
) {
  if (!dbAvailable) return;
  const p = await getPool();
  if (!p) return;
  await p.query(
    `INSERT INTO inventory_items (file_id, sku, qty) VALUES (?, ?, ?);`,
    [fileId, sku, qty],
  );
}

export async function addVendor(fileId: number | null, name: string) {
  if (!dbAvailable) return;
  const p = await getPool();
  if (!p) return;
  await p.query(`INSERT INTO vendors (file_id, name) VALUES (?, ?);`, [
    fileId,
    name,
  ]);
}

export async function getMetrics() {
  // If DB isn't available or pool cannot be obtained, return safe defaults instead of throwing.
  if (!dbAvailable)
    return { totalSales: 0, orders: 0, inventoryItems: 0, vendors: 0 };
  const p = await getPool();
  if (!p) return { totalSales: 0, orders: 0, inventoryItems: 0, vendors: 0 };

  try {
    const [salesRes] = await p.query<any[]>(
      `SELECT COALESCE(SUM(amount),0) as total FROM sales;`,
    );
    const [ordersRes] = await p.query<any[]>(
      `SELECT COUNT(*) as c FROM orders;`,
    );
    const [inventoryRes] = await p.query<any[]>(
      `SELECT COUNT(*) as c FROM inventory_items;`,
    );
    const [vendorsRes] = await p.query<any[]>(
      `SELECT COUNT(DISTINCT name) as c FROM vendors;`,
    );

    return {
      totalSales: Number(salesRes[0]?.total || 0),
      orders: Number(ordersRes[0]?.c || 0),
      inventoryItems: Number(inventoryRes[0]?.c || 0),
      vendors: Number(vendorsRes[0]?.c || 0),
    };
  } catch (err) {
    console.error("Error computing metrics, returning defaults:", err);
    return { totalSales: 0, orders: 0, inventoryItems: 0, vendors: 0 };
  }
}
