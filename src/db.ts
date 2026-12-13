import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  avatar: string;
  locale: string;
  createdAt: string;
}
export interface Company {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  logo: string;
  photo: string;
  document: string;
  phone: string;
  address: string;
  plan: string;
  createdAt: string;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL, avatar TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL DEFAULT 'pt-BR', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE,
  logo TEXT NOT NULL DEFAULT '', photo TEXT NOT NULL DEFAULT '',
  document TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '', plan TEXT NOT NULL DEFAULT 'essencial',
  created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS members (
  company_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL,
  PRIMARY KEY (company_id, user_id));
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, company_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS auth_tokens (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE, expires_at TEXT NOT NULL, used_at TEXT);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, name TEXT NOT NULL,
  document TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '', photo TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS vehicles (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, customer_id TEXT NOT NULL,
  plate TEXT NOT NULL, brand TEXT NOT NULL DEFAULT '', model TEXT NOT NULL DEFAULT '',
  year INTEGER NOT NULL DEFAULT 0, color TEXT NOT NULL DEFAULT '',
  fuel TEXT NOT NULL DEFAULT '', km INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '', photo TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, UNIQUE(company_id, plate));
CREATE TABLE IF NOT EXISTS parts (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, name TEXT NOT NULL,
  sku TEXT NOT NULL DEFAULT '', brand TEXT NOT NULL DEFAULT '',
  stock INTEGER NOT NULL DEFAULT 0, min_stock INTEGER NOT NULL DEFAULT 0,
  cost_cents INTEGER NOT NULL DEFAULT 0, price_cents INTEGER NOT NULL DEFAULT 0,
  photo TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS mechanics (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, name TEXT NOT NULL,
  specialty TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
  photo TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bays (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, number INTEGER NOT NULL,
  vehicle_id TEXT NOT NULL, mechanic_id TEXT, bay_id TEXT,
  status TEXT NOT NULL DEFAULT 'quote', complaint TEXT NOT NULL DEFAULT '',
  diagnosis TEXT NOT NULL DEFAULT '', km INTEGER NOT NULL DEFAULT 0,
  discount_cents INTEGER NOT NULL DEFAULT 0,
  scheduled_at TEXT NOT NULL DEFAULT '', promised_at TEXT NOT NULL DEFAULT '',
  quote_token_hash TEXT NOT NULL DEFAULT '', quote_expires_at TEXT NOT NULL DEFAULT '',
  decided_by TEXT NOT NULL DEFAULT '', decided_at TEXT NOT NULL DEFAULT '',
  delivered_at TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL,
  UNIQUE(company_id, number));
CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY, order_id TEXT NOT NULL, company_id TEXT NOT NULL,
  kind TEXT NOT NULL, part_id TEXT, description TEXT NOT NULL,
  qty REAL NOT NULL DEFAULT 1, unit_price_cents INTEGER NOT NULL DEFAULT 0,
  stock_deducted INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, vehicle_id TEXT NOT NULL,
  mechanic_id TEXT, bay_id TEXT, order_id TEXT, service TEXT NOT NULL DEFAULT '',
  starts_at TEXT NOT NULL, ends_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'booked', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS charges (
  id TEXT PRIMARY KEY, company_id TEXT NOT NULL, purpose TEXT NOT NULL,
  ref_id TEXT NOT NULL, provider TEXT NOT NULL, method TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending', amount_cents INTEGER NOT NULL,
  installments INTEGER NOT NULL DEFAULT 1, checkout_url TEXT NOT NULL DEFAULT '',
  pix_code TEXT NOT NULL DEFAULT '', external_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, paid_at TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS webhook_events (
  id TEXT PRIMARY KEY, provider TEXT NOT NULL, event_id TEXT NOT NULL,
  created_at TEXT NOT NULL, UNIQUE(provider, event_id));
CREATE INDEX IF NOT EXISTS idx_orders_company ON orders(company_id, status);
CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_charges_ref ON charges(company_id, purpose, ref_id);
CREATE INDEX IF NOT EXISTS idx_appt_company ON appointments(company_id, starts_at);
`;

export class Db {
  private sqlite: DatabaseSync;
  constructor(path: string) {
    if (path !== ":memory:")
      mkdirSync(dirname(path) || ".", { recursive: true });
    this.sqlite = new DatabaseSync(path);
    this.sqlite.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
    this.sqlite.exec(SCHEMA);
  }
  run(sql: string, ...params: (string | number | null)[]): void {
    this.sqlite.prepare(sql).run(...params);
  }
  get<T>(sql: string, ...params: (string | number | null)[]): T | undefined {
    return this.sqlite.prepare(sql).get(...params) as T | undefined;
  }
  all<T>(sql: string, ...params: (string | number | null)[]): T[] {
    return this.sqlite.prepare(sql).all(...params) as T[];
  }
  tx(fn: () => void): void {
    this.sqlite.exec("BEGIN");
    try {
      fn();
      this.sqlite.exec("COMMIT");
    } catch (err) {
      this.sqlite.exec("ROLLBACK");
      throw err;
    }
  }
  close(): void {
    this.sqlite.close();
  }
}
