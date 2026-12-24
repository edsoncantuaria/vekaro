import type { Hono } from "hono";
import { z } from "zod";
import { RECEIVABLE_STATUSES, canTransition } from "./domain.js";
import { matchesCode, matchesText } from "./br.js";
import { appSecret, body, requireSession, type AppDeps } from "./context.js";
import { CHARGE_COLS, type ChargeRow } from "./payments.js";
import { planOf } from "./routes-shop.js";
import {
  ORDER_COLS,
  ORDER_JOIN,
  assertShopRefs,
  orderHelpers,
  type OrderRow,
} from "./orders-shared.js";
import { HttpError, id, nowIso, sha256, signHmacHex, token } from "./util.js";

export function registerOrderRoutes(app: Hono, deps: AppDeps) {
  const db = deps.db;
  const { itemsOf, decorate, getOrder } = orderHelpers(db);
  function deductStock(order: OrderRow) {
    for (const item of itemsOf(order.id)) {
      if (item.kind !== "part" || !item.partId || item.stockDeducted) continue;
      const part = db.get<{ name: string; stock: number }>(
        "SELECT name, stock FROM parts WHERE id = ? AND company_id = ?",
        item.partId,
        order.companyId,
      );
      if (!part)
        throw new HttpError(400, "Uma peça da ordem saiu do cadastro.");
      if (part.stock < item.qty)
        throw new HttpError(
          409,
          `Estoque de ${part.name}: ${part.stock}; a ordem pede ${item.qty}. Baixa no negativo não é permitida.`,
        );
    }
    for (const item of itemsOf(order.id)) {
      if (item.kind !== "part" || !item.partId || item.stockDeducted) continue;
      db.run(
        "UPDATE parts SET stock = stock - ? WHERE id = ?",
        Math.ceil(item.qty),
        item.partId,
      );
      db.run("UPDATE order_items SET stock_deducted = 1 WHERE id = ?", item.id);
    }
  }
  function restoreStock(order: OrderRow) {
    for (const item of itemsOf(order.id)) {
      if (item.kind !== "part" || !item.partId || !item.stockDeducted) continue;
      db.run(
        "UPDATE parts SET stock = stock + ? WHERE id = ?",
        Math.ceil(item.qty),
        item.partId,
      );
      db.run("UPDATE order_items SET stock_deducted = 0 WHERE id = ?", item.id);
    }
  }

  app.get("/api/orders", (c) => {
    const s = requireSession(deps, c);
    const status = c.req.query("status") ?? "";
    const mechanicId = c.req.query("mechanicId") ?? "";
    const from = c.req.query("from") ?? "";
    const onlyOpenBalance = c.req.query("balance") === "1";
    const q = (c.req.query("q") ?? "").trim().replace(/^#/, "");
    const rows = db
      .all<OrderRow>(
        `SELECT ${ORDER_COLS} ${ORDER_JOIN}
         WHERE o.company_id = ? AND (? = '' OR o.status = ?)
         AND (? = '' OR o.mechanic_id = ?) AND o.created_at >= ?
         ORDER BY o.number DESC`,
        s.company.id,
        status,
        status,
        mechanicId,
        mechanicId,
        from,
      )
      .filter(
        (o) =>
          matchesText(q, [
            o.plate ?? "",
            o.customerName ?? "",
            String(o.number),
          ]) ||
          matchesCode(q, o.plate ?? "") ||
          matchesCode(q, o.customerPhone ?? ""),
      );
    const orders = onlyOpenBalance
      ? rows
          .filter((o) => RECEIVABLE_STATUSES.includes(o.status))
          .map(decorate)
          .filter((o) => o.balanceCents > 0)
          .slice(0, 300)
      : rows.slice(0, 300).map(decorate);
    return c.json({ orders });
  });

  app.post("/api/orders", async (c) => {
    const s = requireSession(deps, c);
    const d = z
      .object({
        vehicleId: z.string().min(3),
        mechanicId: z.string().nullable().default(null),
        bayId: z.string().nullable().default(null),
        complaint: z.string().max(1000).default(""),
        km: z.number().int().min(0).default(0),
        scheduledAt: z.string().max(40).default(""),
        promisedAt: z.string().max(40).default(""),
      })
      .parse(await body(c));
    if (
      !db.get(
        "SELECT id FROM vehicles WHERE id = ? AND company_id = ?",
        d.vehicleId,
        s.company.id,
      )
    )
      throw new HttpError(400, "Escolha um veículo da oficina.");
    assertShopRefs(db, s.company.id, d);
    const plan = planOf(s.company.plan);
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);
    const used =
      db.get<{ n: number }>(
        "SELECT COUNT(*) AS n FROM orders WHERE company_id = ? AND created_at >= ?",
        s.company.id,
        monthStart.toISOString(),
      )?.n ?? 0;
    if (used >= plan.ordersPerMonth)
      throw new HttpError(
        403,
        `O plano ${plan.name} aceita ${plan.ordersPerMonth} ordens por mês; suba de plano para abrir mais.`,
      );
    const oid = id("ord");
    const number =
      (db.get<{ n: number }>(
        "SELECT COALESCE(MAX(number),0) AS n FROM orders WHERE company_id = ?",
        s.company.id,
      )?.n ?? 0) + 1;
    db.run(
      `INSERT INTO orders (id, company_id, number, vehicle_id, mechanic_id, bay_id, complaint, km, scheduled_at, promised_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      oid,
      s.company.id,
      number,
      d.vehicleId,
      d.mechanicId,
      d.bayId,
      d.complaint,
      d.km,
      d.scheduledAt,
      d.promisedAt,
      nowIso(),
    );
    if (d.km > 0)
      db.run(
        "UPDATE vehicles SET km = MAX(km, ?) WHERE id = ?",
        d.km,
        d.vehicleId,
      );
    return c.json({ order: decorate(getOrder(s.company.id, oid)) }, 201);
  });

  app.get("/api/orders/:id", (c) => {
    const s = requireSession(deps, c);
    const order = getOrder(s.company.id, c.req.param("id"));
    const charges = db.all<ChargeRow>(
      `SELECT ${CHARGE_COLS} FROM charges WHERE company_id = ? AND purpose = 'order' AND ref_id = ? ORDER BY created_at DESC`,
      s.company.id,
      order.id,
    );
    return c.json({ order: decorate(order), charges });
  });

  app.put("/api/orders/:id", async (c) => {
    const s = requireSession(deps, c);
    const order = getOrder(s.company.id, c.req.param("id"));
    const d = z
      .object({
        mechanicId: z.string().nullable().default(null),
        bayId: z.string().nullable().default(null),
        complaint: z.string().max(1000).default(""),
        diagnosis: z.string().max(2000).default(""),
        km: z.number().int().min(0).default(0),
        discountCents: z.number().int().min(0).default(0),
        scheduledAt: z.string().max(40).default(""),
        promisedAt: z.string().max(40).default(""),
      })
      .parse(await body(c));
    assertShopRefs(db, s.company.id, d);
    db.run(
      `UPDATE orders SET mechanic_id = ?, bay_id = ?, complaint = ?, diagnosis = ?, km = ?,
       discount_cents = ?, scheduled_at = ?, promised_at = ? WHERE id = ?`,
      d.mechanicId,
      d.bayId,
      d.complaint,
      d.diagnosis,
      d.km,
      d.discountCents,
      d.scheduledAt,
      d.promisedAt,
      order.id,
    );
    return c.json({ order: decorate(getOrder(s.company.id, order.id)) });
  });

  app.post("/api/orders/:id/items", async (c) => {
    const s = requireSession(deps, c);
    const order = getOrder(s.company.id, c.req.param("id"));
    if (["delivered", "cancelled"].includes(order.status))
      throw new HttpError(
        409,
        "Ordem já fechada; itens não podem ser alterados.",
      );
    const d = z
      .object({
        kind: z.enum(["labor", "part"]),
        partId: z.string().nullable().default(null),
        description: z.string().min(2).max(240),
        qty: z.number().positive().max(10000),
        unitPriceCents: z.number().int().min(0),
      })
      .parse(await body(c));
    if (d.kind === "part") {
      if (!d.partId) throw new HttpError(400, "Escolha a peça do estoque.");
      if (
        !db.get(
          "SELECT id FROM parts WHERE id = ? AND company_id = ?",
          d.partId,
          s.company.id,
        )
      )
        throw new HttpError(400, "Peça não encontrada no estoque.");
    }
    const itemId = id("itm");
    db.tx(() => {
      db.run(
        `INSERT INTO order_items (id, order_id, company_id, kind, part_id, description, qty, unit_price_cents, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        itemId,
        order.id,
        s.company.id,
        d.kind,
        d.kind === "part" ? d.partId : null,
        d.description.trim(),
        d.qty,
        d.unitPriceCents,
        nowIso(),
      );
      if (order.status === "in_progress") deductStock(order);
    });
    return c.json({ order: decorate(getOrder(s.company.id, order.id)) }, 201);
  });

  app.delete("/api/orders/:id/items/:itemId", (c) => {
    const s = requireSession(deps, c);
    const order = getOrder(s.company.id, c.req.param("id"));
    if (["delivered", "cancelled"].includes(order.status))
      throw new HttpError(
        409,
        "Ordem já fechada; itens não podem ser alterados.",
      );
    const item = itemsOf(order.id).find((i) => i.id === c.req.param("itemId"));
    if (!item) throw new HttpError(404, "Item não encontrado na ordem.");
    db.tx(() => {
      if (item.stockDeducted && item.partId)
        db.run(
          "UPDATE parts SET stock = stock + ? WHERE id = ?",
          Math.ceil(item.qty),
          item.partId,
        );
      db.run("DELETE FROM order_items WHERE id = ?", item.id);
    });
    return c.json({ order: decorate(getOrder(s.company.id, order.id)) });
  });

  app.post("/api/orders/:id/status", async (c) => {
    const s = requireSession(deps, c);
    const order = getOrder(s.company.id, c.req.param("id"));
    const d = z.object({ status: z.string() }).parse(await body(c));
    if (!canTransition(order.status, d.status))
      throw new HttpError(
        409,
        `Transição de ordem inválida de ${order.status} para ${d.status}.`,
      );
    db.tx(() => {
      if (d.status === "in_progress") deductStock(order);
      if (d.status === "cancelled") restoreStock(order);
      if (d.status === "cancelled" || d.status === "delivered")
        db.run(
          "UPDATE appointments SET status = ? WHERE order_id = ? AND company_id = ? AND status = 'booked'",
          d.status === "cancelled" ? "cancelled" : "done",
          order.id,
          s.company.id,
        );
      db.run(
        "UPDATE orders SET status = ?, delivered_at = ? WHERE id = ?",
        d.status,
        d.status === "delivered" ? nowIso() : order.deliveredAt,
        order.id,
      );
    });
    return c.json({ order: decorate(getOrder(s.company.id, order.id)) });
  });

  app.post("/api/orders/:id/quote-link", async (c) => {
    const s = requireSession(deps, c);
    const order = getOrder(s.company.id, c.req.param("id"));
    const d = z
      .object({ sendEmail: z.boolean().default(false) })
      .parse(await body(c).catch(() => ({})));
    if (itemsOf(order.id).length === 0)
      throw new HttpError(
        400,
        "O orçamento precisa de pelo menos um item antes de ir para o cliente.",
      );
    if (!["quote", "awaiting_approval", "rejected"].includes(order.status))
      throw new HttpError(409, "Essa ordem já saiu da fase de orçamento.");
    // Recusa antes de gravar: e-mail impossível não pode deixar a ordem pela metade.
    if (d.sendEmail && !order.customerEmail)
      throw new HttpError(
        400,
        "Cliente sem e-mail cadastrado; copie o link e envie manualmente.",
      );
    if (d.sendEmail && !deps.mailer.configured)
      throw new HttpError(
        503,
        "E-mail (SMTP) não configurado. Configure SMTP_HOST e SMTP_FROM, ou gere o link sem e-mail.",
        "errNoSmtp",
      );
    const expires = Date.now() + 7 * 24 * 3600 * 1000;
    const payload = `${order.id}.${expires}.${token("q")}`;
    const signed = `${Buffer.from(payload).toString("base64url")}.${signHmacHex(payload, appSecret(deps))}`;
    db.run(
      "UPDATE orders SET status = 'awaiting_approval', quote_token_hash = ?, quote_expires_at = ?, decided_by = '', decided_at = '' WHERE id = ?",
      sha256(signed),
      new Date(expires).toISOString(),
      order.id,
    );
    const url = `${deps.paymentEnv.appUrl}/orcamento/${signed}`;
    let emailSent = false;
    if (d.sendEmail && order.customerEmail) {
      const full = decorate(getOrder(s.company.id, order.id));
      await deps.mailer.send(
        order.customerEmail,
        `Seu orçamento da ${s.company.name} — ordem ${order.number}`,
        `Olá, ${order.customerName}. Preparei o orçamento do seu ${order.brand} ${order.model} (${order.plate}).\n\nTotal: R$ ${(full.totalCents / 100).toFixed(2).replace(".", ",")}\n\nVeja os itens e aprove ou recuse aqui:\n${url}\n\nO link vale por 7 dias.`,
      );
      emailSent = true;
    }
    return c.json({
      url,
      emailSent,
      order: decorate(getOrder(s.company.id, order.id)),
    });
  });

  function publicOrder(signed: string) {
    const [encoded, sig] = signed.split(".");
    if (!encoded || !sig) throw new HttpError(404, "Orçamento não encontrado.");
    const payload = Buffer.from(encoded, "base64url").toString("utf8");
    if (signHmacHex(payload, appSecret(deps)) !== sig)
      throw new HttpError(404, "Orçamento não encontrado.");
    const [orderId, expires] = payload.split(".");
    if (!orderId || Number(expires) < Date.now())
      throw new HttpError(
        410,
        "Link de orçamento vencido; peça um novo para a oficina.",
      );
    const order = db.get<OrderRow>(
      `SELECT ${ORDER_COLS} ${ORDER_JOIN} WHERE o.id = ? AND o.quote_token_hash = ?`,
      orderId,
      sha256(signed),
    );
    if (!order) throw new HttpError(404, "Orçamento não encontrado.");
    const company = db.get<{
      name: string;
      logo: string;
      phone: string;
      address: string;
    }>(
      "SELECT name, logo, phone, address FROM companies WHERE id = ?",
      order.companyId,
    );
    return { order, company };
  }

  app.get("/api/public/quote/:token", (c) => {
    const { order, company } = publicOrder(c.req.param("token"));
    const full = decorate(order);
    return c.json({
      company,
      order: {
        number: full.number,
        status: full.status,
        complaint: full.complaint,
        diagnosis: full.diagnosis,
        plate: full.plate,
        brand: full.brand,
        model: full.model,
        vehiclePhoto: full.vehiclePhoto,
        customerName: full.customerName,
        items: full.items.map((i) => ({
          kind: i.kind,
          description: i.description,
          qty: i.qty,
          unitPriceCents: i.unitPriceCents,
        })),
        laborCents: full.laborCents,
        partsCents: full.partsCents,
        discountCents: full.discountCents,
        totalCents: full.totalCents,
        decidedBy: full.decidedBy,
        decidedAt: full.decidedAt,
      },
    });
  });

  app.post("/api/public/quote/:token/decision", async (c) => {
    const { order } = publicOrder(c.req.param("token"));
    const d = z
      .object({
        decision: z.enum(["approved", "rejected"]),
        name: z.string().min(2).max(160),
      })
      .parse(await body(c));
    if (order.status !== "awaiting_approval")
      throw new HttpError(409, "Esse orçamento já foi respondido.");
    db.run(
      "UPDATE orders SET status = ?, decided_by = ?, decided_at = ? WHERE id = ?",
      d.decision,
      d.name.trim(),
      nowIso(),
      order.id,
    );
    return c.json({ ok: true, status: d.decision });
  });
}
