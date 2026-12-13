import type { Context } from "hono";
import { getCookie } from "hono/cookie";
import type { Company, Db, User } from "./db.js";
import type { Mailer } from "./mail.js";
import type { FetchFn, PaymentEnv } from "./payments.js";
import { HttpError, id, sha256, token } from "./util.js";

export interface AppDeps {
  db: Db;
  mailer: Mailer;
  paymentEnv: PaymentEnv;
  fetchFn: FetchFn;
  staticDir?: string;
  env?: NodeJS.ProcessEnv;
}
export interface Session {
  user: User;
  company: Company;
  role: string;
}
export const COOKIE = "krevta_session";

export function requireSession(deps: AppDeps, c: Context): Session {
  const raw = getCookie(c, COOKIE);
  if (!raw) throw new HttpError(401, "Entre na minha oficina para continuar.");
  const row = deps.db.get<{
    userId: string;
    companyId: string;
    expiresAt: string;
  }>(
    "SELECT user_id AS userId, company_id AS companyId, expires_at AS expiresAt FROM sessions WHERE token_hash = ?",
    sha256(raw),
  );
  if (!row || row.expiresAt < new Date().toISOString())
    throw new HttpError(401, "Minha sessão expirou; entre de novo.");
  const user = deps.db.get<User>(
    `SELECT id, name, email, password_hash AS passwordHash, avatar, locale, created_at AS createdAt
     FROM users WHERE id = ?`,
    row.userId,
  );
  const company = deps.db.get<Company>(
    `SELECT id, owner_id AS ownerId, name, slug, logo, photo, document, phone, address, plan,
     created_at AS createdAt FROM companies WHERE id = ?`,
    row.companyId,
  );
  const member = deps.db.get<{ role: string }>(
    "SELECT role FROM members WHERE company_id = ? AND user_id = ?",
    row.companyId,
    row.userId,
  );
  if (!user || !company || !member)
    throw new HttpError(401, "Entre na minha oficina para continuar.");
  return { user, company, role: member.role };
}

export function appSecret(deps: AppDeps): string {
  const fromEnv = (deps.env ?? process.env).APP_SECRET;
  if (fromEnv) return fromEnv;
  const row = deps.db.get<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'app_secret'",
  );
  if (row) return row.value;
  const secret = token("sec");
  deps.db.run(
    "INSERT INTO settings (key, value) VALUES ('app_secret', ?)",
    secret,
  );
  return secret;
}
export const newId = id;
export async function body<T>(c: Context): Promise<T> {
  try {
    return (await c.req.json()) as T;
  } catch {
    throw new HttpError(400, "Não entendi os dados que você me mandou.");
  }
}
export function publicUser(u: User) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    avatar: u.avatar,
    locale: u.locale,
  };
}
export function publicCompany(co: Company) {
  return {
    id: co.id,
    name: co.name,
    slug: co.slug,
    logo: co.logo,
    photo: co.photo,
    document: co.document,
    phone: co.phone,
    address: co.address,
    plan: co.plan,
    createdAt: co.createdAt,
  };
}
