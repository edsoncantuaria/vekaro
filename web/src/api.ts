export type Locale = "pt-BR" | "en" | "es";
export interface Company {
  id: string;
  name: string;
  slug: string;
  logo: string;
  photo: string;
  document: string;
  phone: string;
  address: string;
  plan: string;
}
export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string;
  locale: Locale;
}
export interface OrderItem {
  id: string;
  kind: string;
  partId: string | null;
  description: string;
  qty: number;
  unitPriceCents: number;
  stockDeducted: number;
  partPhoto: string | null;
}
export interface Order {
  id: string;
  number: number;
  vehicleId: string;
  mechanicId: string | null;
  bayId: string | null;
  status: string;
  complaint: string;
  diagnosis: string;
  km: number;
  discountCents: number;
  scheduledAt: string;
  promisedAt: string;
  decidedBy: string;
  decidedAt: string;
  createdAt: string;
  plate: string;
  brand: string;
  model: string;
  vehiclePhoto: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  mechanicName: string | null;
  bayName: string | null;
  items: OrderItem[];
  laborCents: number;
  partsCents: number;
  subtotalCents: number;
  totalCents: number;
  paidCents: number;
  balanceCents: number;
}
export interface Charge {
  id: string;
  purpose: string;
  refId: string;
  provider: string;
  method: string;
  status: string;
  amountCents: number;
  installments: number;
  checkoutUrl: string;
  pixCode: string;
  createdAt: string;
  paidAt: string;
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Erro ${res.status}`);
  return data;
}
export const post = <T>(path: string, bodyValue: unknown) =>
  api<T>(path, { method: "POST", body: JSON.stringify(bodyValue) });
export const put = <T>(path: string, bodyValue: unknown) =>
  api<T>(path, { method: "PUT", body: JSON.stringify(bodyValue) });
export const del = <T>(path: string) => api<T>(path, { method: "DELETE" });

export function money(cents: number, locale: Locale): string {
  return (cents / 100).toLocaleString(locale === "pt-BR" ? "pt-BR" : locale, {
    style: "currency",
    currency: "BRL",
  });
}
export function plateFmt(plate: string): string {
  return plate.length === 7 ? `${plate.slice(0, 3)}-${plate.slice(3)}` : plate;
}
export function dateFmt(iso: string, locale: Locale): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(locale === "pt-BR" ? "pt-BR" : locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
export const centsFromInput = (v: string) =>
  Math.round(Number(v.replace(/\./g, "").replace(",", ".")) * 100) || 0;
export const inputFromCents = (c: number) =>
  (c / 100).toFixed(2).replace(".", ",");
