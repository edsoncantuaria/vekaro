export const PLANS = {
  essencial: {
    name: "Essencial",
    priceCents: 14900,
    ordersPerMonth: 40,
    bays: 2,
    mechanics: 3,
  },
  oficina: {
    name: "Oficina",
    priceCents: 29900,
    ordersPerMonth: 150,
    bays: 6,
    mechanics: 10,
  },
  rede: {
    name: "Rede",
    priceCents: 59900,
    ordersPerMonth: 100000,
    bays: 100,
    mechanics: 100,
  },
} as const;
export type PlanKey = keyof typeof PLANS;
export const isPlan = (v: string): v is PlanKey => v in PLANS;

export const ORDER_STATUSES = [
  "quote",
  "awaiting_approval",
  "approved",
  "rejected",
  "in_progress",
  "ready",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  quote: ["awaiting_approval", "approved", "cancelled"],
  awaiting_approval: ["approved", "rejected", "quote", "cancelled"],
  approved: ["in_progress", "cancelled"],
  rejected: ["quote", "cancelled"],
  in_progress: ["ready", "cancelled"],
  ready: ["delivered", "in_progress"],
  delivered: [],
  cancelled: [],
};
/** Fases em que o saldo da ordem já é cobrável. */
export const RECEIVABLE_STATUSES: string[] = [
  "approved",
  "in_progress",
  "ready",
  "delivered",
];
export const canTransition = (from: string, to: string): boolean =>
  (TRANSITIONS[from as OrderStatus] ?? []).includes(to as OrderStatus);

export interface OrderItemLike {
  kind: string;
  qty: number;
  unitPriceCents: number;
}
export function orderTotals(items: OrderItemLike[], discountCents: number) {
  const laborCents = items
    .filter((i) => i.kind === "labor")
    .reduce((s, i) => s + Math.round(i.qty * i.unitPriceCents), 0);
  const partsCents = items
    .filter((i) => i.kind === "part")
    .reduce((s, i) => s + Math.round(i.qty * i.unitPriceCents), 0);
  const subtotalCents = laborCents + partsCents;
  const discount = Math.min(Math.max(0, discountCents), subtotalCents);
  return {
    laborCents,
    partsCents,
    subtotalCents,
    discountCents: discount,
    totalCents: subtotalCents - discount,
  };
}

export function normalizePlate(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}
/** Placa antiga ABC1234 ou Mercosul ABC1D23. */
export function isValidPlate(raw: string): boolean {
  const plate = normalizePlate(raw);
  return (
    /^[A-Z]{3}[0-9]{4}$/.test(plate) ||
    /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/.test(plate)
  );
}
export function formatPlate(raw: string): string {
  const plate = normalizePlate(raw);
  return plate.length === 7 ? `${plate.slice(0, 3)}-${plate.slice(3)}` : plate;
}

/** Intervalo [início, fim) do mês YYYY-MM em UTC, sem depender do fuso do processo. */
export function monthRange(month: string): { start: string; end: string } {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) throw new Error("mês inválido");
  const year = Number(match[1]);
  const mon = Number(match[2]);
  if (mon < 1 || mon > 12) throw new Error("mês inválido");
  const start = new Date(Date.UTC(year, mon - 1, 1)).toISOString();
  const end = new Date(Date.UTC(year, mon, 1)).toISOString();
  return { start, end };
}
export function overlaps(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}
