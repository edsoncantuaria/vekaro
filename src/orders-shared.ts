import type { Db } from "./db.js";
import { orderTotals } from "./domain.js";
import { HttpError } from "./util.js";

export interface OrderRow {
  id: string;
  companyId: string;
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
  deliveredAt: string;
  createdAt: string;
  plate?: string;
  brand?: string;
  model?: string;
  vehiclePhoto?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  mechanicName?: string | null;
  bayName?: string | null;
}
export const ORDER_COLS = `o.id, o.company_id AS companyId, o.number, o.vehicle_id AS vehicleId,
  m.id AS mechanicId, b.id AS bayId, o.status, o.complaint, o.diagnosis, o.km,
  o.discount_cents AS discountCents, o.scheduled_at AS scheduledAt, o.promised_at AS promisedAt,
  o.decided_by AS decidedBy, o.decided_at AS decidedAt, o.delivered_at AS deliveredAt,
  o.created_at AS createdAt, v.plate, v.brand, v.model, v.photo AS vehiclePhoto,
  cu.id AS customerId, cu.name AS customerName, cu.phone AS customerPhone, cu.email AS customerEmail,
  m.name AS mechanicName, b.name AS bayName`;
export const ORDER_JOIN = `FROM orders o
  JOIN vehicles v ON v.id = o.vehicle_id
  JOIN customers cu ON cu.id = v.customer_id
  LEFT JOIN mechanics m ON m.id = o.mechanic_id
  LEFT JOIN bays b ON b.id = o.bay_id`;

/** Mecânico e box informados precisam ser desta oficina. */
export function assertShopRefs(
  db: Db,
  companyId: string,
  refs: { mechanicId: string | null; bayId: string | null },
) {
  if (
    refs.mechanicId &&
    !db.get(
      "SELECT id FROM mechanics WHERE id = ? AND company_id = ?",
      refs.mechanicId,
      companyId,
    )
  )
    throw new HttpError(400, "Escolha um mecânico da equipe.", "errMechanic");
  if (
    refs.bayId &&
    !db.get(
      "SELECT id FROM bays WHERE id = ? AND company_id = ?",
      refs.bayId,
      companyId,
    )
  )
    throw new HttpError(400, "Escolha um box da oficina.", "errBay");
}

export function orderHelpers(db: Db) {
  function itemsOf(orderId: string) {
    return db.all<{
      id: string;
      kind: string;
      partId: string | null;
      description: string;
      qty: number;
      unitPriceCents: number;
      stockDeducted: number;
      partPhoto: string | null;
    }>(
      `SELECT i.id, i.kind, i.part_id AS partId, i.description, i.qty,
     i.unit_price_cents AS unitPriceCents, i.stock_deducted AS stockDeducted,
     p.photo AS partPhoto
     FROM order_items i LEFT JOIN parts p ON p.id = i.part_id
     WHERE i.order_id = ? ORDER BY i.created_at`,
      orderId,
    );
  }
  function paidOf(orderId: string): number {
    return (
      db.get<{ n: number }>(
        "SELECT COALESCE(SUM(amount_cents),0) AS n FROM charges WHERE purpose = 'order' AND ref_id = ? AND status = 'paid'",
        orderId,
      )?.n ?? 0
    );
  }
  function decorate(order: OrderRow) {
    const items = itemsOf(order.id);
    const totals = orderTotals(items, order.discountCents);
    const paidCents = paidOf(order.id);
    return {
      ...order,
      items,
      ...totals,
      paidCents,
      balanceCents: totals.totalCents - paidCents,
    };
  }
  function getOrder(companyId: string, orderId: string): OrderRow {
    const order = db.get<OrderRow>(
      `SELECT ${ORDER_COLS} ${ORDER_JOIN} WHERE o.id = ? AND o.company_id = ?`,
      orderId,
      companyId,
    );
    if (!order) throw new HttpError(404, "Ordem não encontrada nesta oficina.");
    return order;
  }
  return { itemsOf, decorate, getOrder };
}
export type OrderHelpers = ReturnType<typeof orderHelpers>;
