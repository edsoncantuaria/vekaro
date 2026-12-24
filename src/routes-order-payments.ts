import type { Hono } from "hono";
import { z } from "zod";
import { body, requireSession, type AppDeps } from "./context.js";
import {
  CHARGE_COLS,
  createCharge,
  markChargePaid,
  type ChargeRow,
} from "./payments.js";
import { orderHelpers } from "./orders-shared.js";
import { HttpError, id, nowIso } from "./util.js";

export function registerOrderPaymentRoutes(app: Hono, deps: AppDeps) {
  const db = deps.db;
  const { decorate, getOrder } = orderHelpers(db);
  app.post("/api/orders/:id/payments", async (c) => {
    const s = requireSession(deps, c);
    const order = decorate(getOrder(s.company.id, c.req.param("id")));
    const d = z
      .object({
        amountCents: z.number().int().positive(),
        method: z.enum(["dinheiro", "cartao", "pix", "transferencia"]),
        installments: z.number().int().min(1).max(12).default(1),
      })
      .parse(await body(c));
    if (d.amountCents > order.balanceCents)
      throw new HttpError(
        400,
        `O saldo dessa ordem é R$ ${(order.balanceCents / 100).toFixed(2).replace(".", ",")}; pagamento parcial aceito até esse valor.`,
      );
    const chargeId = id("chg");
    db.run(
      `INSERT INTO charges (id, company_id, purpose, ref_id, provider, method, status, amount_cents, installments, created_at, paid_at)
       VALUES (?, ?, 'order', ?, 'manual', ?, 'paid', ?, ?, ?, ?)`,
      chargeId,
      s.company.id,
      order.id,
      d.method,
      d.amountCents,
      d.installments,
      nowIso(),
      nowIso(),
    );
    const charge = db.get<ChargeRow>(
      `SELECT ${CHARGE_COLS} FROM charges WHERE id = ?`,
      chargeId,
    );
    return c.json(
      { charge, order: decorate(getOrder(s.company.id, order.id)) },
      201,
    );
  });

  app.post("/api/orders/:id/charge", async (c) => {
    const s = requireSession(deps, c);
    const order = decorate(getOrder(s.company.id, c.req.param("id")));
    const d = z
      .object({
        provider: z.enum(["pix", "stripe", "mercadopago"]),
        amountCents: z.number().int(),
        installments: z.number().int().min(1).max(12),
      })
      .parse(await body(c));
    if (order.balanceCents <= 0)
      throw new HttpError(409, "Essa ordem já está quitada.");
    const charge = await createCharge(
      deps.db,
      {
        companyId: s.company.id,
        companyName: s.company.name,
        purpose: "order",
        refId: order.id,
        title: `${s.company.name} — ordem ${order.number} (${order.plate})`,
        provider: d.provider,
        amountCents: d.amountCents,
        installments: d.installments,
        maxCents: order.balanceCents,
      },
      deps.paymentEnv,
      deps.fetchFn,
    );
    return c.json({ charge }, 201);
  });

  /** Pix não tem webhook: a oficina confirma depois de ver o valor na conta. */
  app.post("/api/orders/:id/charges/:chargeId/confirm", (c) => {
    const s = requireSession(deps, c);
    const order = decorate(getOrder(s.company.id, c.req.param("id")));
    const charge = db.get<ChargeRow>(
      `SELECT ${CHARGE_COLS} FROM charges WHERE id = ? AND company_id = ? AND purpose = 'order'
       AND ref_id = ? AND provider = 'pix' AND status = 'pending'`,
      c.req.param("chargeId"),
      s.company.id,
      order.id,
    );
    if (!charge)
      throw new HttpError(
        404,
        "Cobrança Pix pendente não encontrada.",
        "errPixNotFound",
      );
    if (charge.amountCents > order.balanceCents)
      throw new HttpError(
        409,
        "O valor desse Pix passa do saldo atual da ordem; registre o recebimento pelo valor certo.",
        "errPixOverBalance",
      );
    markChargePaid(db, charge.id);
    db.run("UPDATE charges SET method = 'pix' WHERE id = ?", charge.id);
    return c.json({ order: decorate(getOrder(s.company.id, order.id)) });
  });

  app.get("/api/orders/:id/receipt/:chargeId", (c) => {
    const s = requireSession(deps, c);
    const order = decorate(getOrder(s.company.id, c.req.param("id")));
    const charge = db.get<ChargeRow>(
      `SELECT ${CHARGE_COLS} FROM charges WHERE id = ? AND company_id = ? AND purpose = 'order' AND ref_id = ? AND status = 'paid'`,
      c.req.param("chargeId"),
      s.company.id,
      order.id,
    );
    if (!charge) throw new HttpError(404, "Recibo não encontrado.");
    return c.json({
      receipt: {
        number: charge.id.slice(-8).toUpperCase(),
        issuedAt: charge.paidAt || charge.createdAt,
        company: {
          name: s.company.name,
          document: s.company.document,
          phone: s.company.phone,
          address: s.company.address,
          logo: s.company.logo,
        },
        customerName: order.customerName,
        plate: order.plate,
        vehicle: `${order.brand} ${order.model}`.trim(),
        orderNumber: order.number,
        items: order.items.map((i) => ({
          kind: i.kind,
          description: i.description,
          qty: i.qty,
          unitPriceCents: i.unitPriceCents,
        })),
        totalCents: order.totalCents,
        amountCents: charge.amountCents,
        paidCents: order.paidCents,
        balanceCents: order.balanceCents,
        provider: charge.provider,
        method: charge.method,
        installments: charge.installments,
      },
    });
  });
}
