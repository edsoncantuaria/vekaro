import {
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    /** Chave do texto na interface, para a mensagem sair no idioma do usuário. */
    public code?: string,
  ) {
    super(message);
  }
}
export const id = (p: string) => `${p}_${randomBytes(9).toString("base64url")}`;
export const token = (p: string) =>
  `${p}_${randomBytes(24).toString("base64url")}`;
export const nowIso = () => new Date().toISOString();
export const sha256 = (v: string) =>
  createHash("sha256").update(v).digest("hex");
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}
export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return (
    candidate.length === expected.length && timingSafeEqual(candidate, expected)
  );
}
export function slugify(value: string): string {
  const slug = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "oficina";
}
export class RateLimiter {
  private hits = new Map<string, number[]>();
  constructor(
    private limit: number,
    private windowMs: number,
  ) {}
  check(key: string): boolean {
    const now = Date.now();
    const recent = (this.hits.get(key) ?? []).filter(
      (t) => now - t < this.windowMs,
    );
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return false;
    }
    recent.push(now);
    this.hits.set(key, recent);
    return true;
  }
}
function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
export const signHmacHex = (payload: string, secret: string) =>
  createHmac("sha256", secret).update(payload).digest("hex");
export function verifyStripeSignature(
  payload: string,
  header: string,
  secret: string,
): boolean {
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i), p.slice(i + 1)];
    }),
  );
  if (!parts.t || !parts.v1) return false;
  if (Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return false;
  return safeEqual(signHmacHex(`${parts.t}.${payload}`, secret), parts.v1);
}
export function verifyMpSignature(
  header: string,
  secret: string,
  dataId: string,
  requestId: string,
): boolean {
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }),
  );
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${parts.ts};`;
  return safeEqual(signHmacHex(manifest, secret), parts.v1);
}
export function checkPhoto(value: unknown): string {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value !== "string")
    throw new HttpError(400, "A foto precisa ser uma imagem.");
  if (!/^data:image\/(png|jpeg|webp);base64,/.test(value))
    throw new HttpError(400, "Foto aceita em PNG, JPEG ou WebP.");
  if (value.length > 900_000)
    throw new HttpError(
      400,
      "A foto ficou grande demais; o limite é cerca de 650 KB.",
    );
  return value;
}
