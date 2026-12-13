import type { Hono } from "hono";
import { monthRange } from "./domain.js";
import { requireSession, type AppDeps } from "./context.js";
import { HttpError } from "./util.js";

export function registerReportRoutes(app: Hono, deps: AppDeps) {
  const db = deps.db;
  app.get("/api/report", (c) => {
    const s = requireSession(deps, c);
    const month = c.req.query("month") ?? new Date().toISOString().slice(0, 7);
    let range: { start: string; end: string };
    try {
      range = monthRange(month);
    } catch {
      throw new HttpError(400, "Meu mês precisa vir como AAAA-MM.");
    }
    const received = db.get<{ n: number; total: number }>(
      `SELECT COUNT(*) AS n, COALESCE(SUM(amount_cents),0) AS total FROM charges
         WHERE company_id = ? AND purpose = 'order' AND status = 'paid' AND paid_at >= ? AND paid_at < ?`,
      s.company.id,
      range.start,
      range.end,
    ) ?? { n: 0, total: 0 };
    const delivered = db.all<{ totalCents: number }>(
      `SELECT COALESCE((SELECT SUM(qty * unit_price_cents) FROM order_items WHERE order_id = o.id), 0)
       - o.discount_cents AS totalCents
       FROM orders o
       WHERE o.company_id = ? AND o.delivered_at >= ? AND o.delivered_at < ?`,
      s.company.id,
      range.start,
      range.end,
    );
    const deliveredTotals = delivered.map((o) => Math.max(0, o.totalCents));
    const opened =
      db.get<{ n: number }>(
        "SELECT COUNT(*) AS n FROM orders WHERE company_id = ? AND created_at >= ? AND created_at < ?",
        s.company.id,
        range.start,
        range.end,
      )?.n ?? 0;
    const byStatus = db.all<{ status: string; n: number }>(
      "SELECT status, COUNT(*) AS n FROM orders WHERE company_id = ? GROUP BY status",
      s.company.id,
    );
    const topParts = db.all<{
      description: string;
      qty: number;
      totalCents: number;
    }>(
      `SELECT i.description, SUM(i.qty) AS qty, SUM(i.qty * i.unit_price_cents) AS totalCents
       FROM order_items i JOIN orders o ON o.id = i.order_id
       WHERE i.company_id = ? AND i.kind = 'part' AND o.created_at >= ? AND o.created_at < ?
       GROUP BY i.description ORDER BY qty DESC LIMIT 8`,
      s.company.id,
      range.start,
      range.end,
    );
    const byMechanic = db.all<{ name: string; orders: number }>(
      `SELECT m.name, COUNT(o.id) AS orders FROM mechanics m
       LEFT JOIN orders o ON o.mechanic_id = m.id AND o.created_at >= ? AND o.created_at < ?
       WHERE m.company_id = ? GROUP BY m.id ORDER BY orders DESC`,
      range.start,
      range.end,
      s.company.id,
    );
    const lowStock = db.all(
      `SELECT id, name, sku, stock, min_stock AS minStock, photo FROM parts
       WHERE company_id = ? AND stock <= min_stock ORDER BY stock, name LIMIT 20`,
      s.company.id,
    );
    const receivableRows = db.all<{ balanceCents: number }>(
      `SELECT COALESCE((SELECT SUM(qty * unit_price_cents) FROM order_items WHERE order_id = o.id), 0)
       - o.discount_cents
       - COALESCE((SELECT SUM(amount_cents) FROM charges WHERE purpose = 'order' AND ref_id = o.id AND status = 'paid'), 0)
       AS balanceCents
       FROM orders o
       WHERE o.company_id = ? AND o.status IN ('approved','in_progress','ready','delivered')`,
      s.company.id,
    );
    const receivable = receivableRows
      .filter((o) => o.balanceCents > 0)
      .reduce((sum, o) => sum + o.balanceCents, 0);
    return c.json({
      month,
      receivedCents: received.total,
      payments: received.n,
      delivered: delivered.length,
      deliveredCents: deliveredTotals.reduce((a, b) => a + b, 0),
      ticketCents: delivered.length
        ? Math.round(
            deliveredTotals.reduce((a, b) => a + b, 0) / delivered.length,
          )
        : 0,
      opened,
      receivableCents: receivable,
      byStatus,
      topParts,
      byMechanic,
      lowStock,
    });
  });
}
