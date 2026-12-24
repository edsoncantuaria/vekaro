import type { Hono } from "hono";
import { z } from "zod";
import { PLANS, isPlan, isValidPlate, normalizePlate } from "./domain.js";
import { body, requireSession, type AppDeps } from "./context.js";
import { isAcceptableDocument, matchesCode, matchesText } from "./br.js";
import { HttpError, checkPhoto, id, nowIso } from "./util.js";

const str = (max: number) => z.string().max(max).default("");
const customerSchema = z.object({
  name: z.string().min(2).max(160),
  document: str(40),
  phone: str(40),
  email: z.string().max(200).default(""),
  address: str(240),
  notes: str(500),
  photo: z.string().optional(),
});
const vehicleSchema = z.object({
  customerId: z.string().min(3),
  plate: z.string().min(7).max(10),
  brand: str(80),
  model: str(120),
  year: z.number().int().min(0).max(2100).default(0),
  color: str(60),
  fuel: str(60),
  km: z.number().int().min(0).default(0),
  notes: str(500),
  photo: z.string().optional(),
});
const partSchema = z.object({
  name: z.string().min(2).max(200),
  sku: str(80),
  brand: str(80),
  stock: z.number().int().min(0).default(0),
  minStock: z.number().int().min(0).default(0),
  costCents: z.number().int().min(0).default(0),
  priceCents: z.number().int().min(0).default(0),
  photo: z.string().optional(),
});
export function planOf(plan: string) {
  return PLANS[isPlan(plan) ? plan : "essencial"];
}

export function assertDocument(next: string, saved = "") {
  if (!isAcceptableDocument(next, saved))
    throw new HttpError(
      400,
      "CPF ou CNPJ não confere; revise os dígitos.",
      "badDocument",
    );
}

export function registerShopRoutes(app: Hono, deps: AppDeps) {
  const db = deps.db;

  app.get("/api/customers", (c) => {
    const s = requireSession(deps, c);
    const q = c.req.query("q") ?? "";
    const customers = db
      .all<{ name: string; phone: string; document: string; email: string }>(
        `SELECT id, name, document, phone, email, address, notes, photo, created_at AS createdAt
         FROM customers WHERE company_id = ? ORDER BY name`,
        s.company.id,
      )
      .filter(
        (row) =>
          matchesText(q, [row.name, row.phone, row.document, row.email]) ||
          matchesCode(q, row.phone) ||
          matchesCode(q, row.document),
      );
    // Seletores precisam da lista inteira; sem as fotos ela continua leve.
    if (c.req.query("options"))
      return c.json({
        customers: customers.map((row) => ({ ...row, photo: "" })),
      });
    return c.json({ customers: customers.slice(0, 300) });
  });
  app.post("/api/customers", async (c) => {
    const s = requireSession(deps, c);
    const d = customerSchema.parse(await body(c));
    assertDocument(d.document);
    const cid = id("cus");
    db.run(
      `INSERT INTO customers (id, company_id, name, document, phone, email, address, notes, photo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      cid,
      s.company.id,
      d.name.trim(),
      d.document,
      d.phone,
      d.email,
      d.address,
      d.notes,
      checkPhoto(d.photo),
      nowIso(),
    );
    return c.json({ id: cid }, 201);
  });
  app.put("/api/customers/:id", async (c) => {
    const s = requireSession(deps, c);
    const d = customerSchema.parse(await body(c));
    const cur = db.get<{ photo: string; document: string }>(
      "SELECT photo, document FROM customers WHERE id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    if (!cur) throw new HttpError(404, "Cliente não encontrado nesta oficina.");
    assertDocument(d.document, cur.document);
    db.run(
      `UPDATE customers SET name = ?, document = ?, phone = ?, email = ?, address = ?, notes = ?, photo = ?
       WHERE id = ? AND company_id = ?`,
      d.name.trim(),
      d.document,
      d.phone,
      d.email,
      d.address,
      d.notes,
      checkPhoto(d.photo ?? cur.photo),
      c.req.param("id"),
      s.company.id,
    );
    return c.json({ ok: true });
  });
  app.delete("/api/customers/:id", (c) => {
    const s = requireSession(deps, c);
    const used = db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM vehicles WHERE customer_id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    if ((used?.n ?? 0) > 0)
      throw new HttpError(
        409,
        "Esse cliente tem veículo cadastrado; o histórico dele não pode ser apagado.",
      );
    db.run(
      "DELETE FROM customers WHERE id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    return c.json({ ok: true });
  });

  app.get("/api/vehicles", (c) => {
    const s = requireSession(deps, c);
    const q = c.req.query("q") ?? "";
    const vehicles = db
      .all<{
        plate: string;
        brand: string;
        model: string;
        customerName: string;
        customerPhone: string;
      }>(
        `SELECT v.id, v.customer_id AS customerId, c.name AS customerName, c.phone AS customerPhone,
         v.plate, v.brand, v.model, v.year, v.color, v.fuel, v.km, v.notes, v.photo,
         v.created_at AS createdAt
         FROM vehicles v JOIN customers c ON c.id = v.customer_id
         WHERE v.company_id = ? ORDER BY c.name, v.plate`,
        s.company.id,
      )
      .filter(
        (row) =>
          matchesText(q, [row.brand, row.model, row.customerName, row.plate]) ||
          matchesCode(q, row.plate) ||
          matchesCode(q, row.customerPhone),
      );
    if (c.req.query("options"))
      return c.json({
        vehicles: vehicles.map((row) => ({ ...row, photo: "" })),
      });
    return c.json({ vehicles: vehicles.slice(0, 300) });
  });
  function saveVehicle(
    companyId: string,
    d: z.infer<typeof vehicleSchema>,
    existingId?: string,
  ) {
    if (!isValidPlate(d.plate))
      throw new HttpError(
        400,
        "A placa precisa ser ABC-1234 ou ABC1D23 (Mercosul).",
      );
    const customer = db.get(
      "SELECT id FROM customers WHERE id = ? AND company_id = ?",
      d.customerId,
      companyId,
    );
    if (!customer)
      throw new HttpError(400, "Escolha o dono do veículo entre os clientes.");
    const plate = normalizePlate(d.plate);
    const clash = db.get<{ id: string }>(
      "SELECT id FROM vehicles WHERE company_id = ? AND plate = ?",
      companyId,
      plate,
    );
    if (clash && clash.id !== existingId)
      throw new HttpError(
        409,
        "Já existe veículo com essa placa nesta oficina.",
      );
    return plate;
  }
  app.post("/api/vehicles", async (c) => {
    const s = requireSession(deps, c);
    const d = vehicleSchema.parse(await body(c));
    const plate = saveVehicle(s.company.id, d);
    const vid = id("veh");
    db.run(
      `INSERT INTO vehicles (id, company_id, customer_id, plate, brand, model, year, color, fuel, km, notes, photo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      vid,
      s.company.id,
      d.customerId,
      plate,
      d.brand,
      d.model,
      d.year,
      d.color,
      d.fuel,
      d.km,
      d.notes,
      checkPhoto(d.photo),
      nowIso(),
    );
    return c.json({ id: vid }, 201);
  });
  app.put("/api/vehicles/:id", async (c) => {
    const s = requireSession(deps, c);
    const d = vehicleSchema.parse(await body(c));
    const cur = db.get<{ photo: string }>(
      "SELECT photo FROM vehicles WHERE id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    if (!cur) throw new HttpError(404, "Veículo não encontrado nesta oficina.");
    const plate = saveVehicle(s.company.id, d, c.req.param("id"));
    db.run(
      `UPDATE vehicles SET customer_id = ?, plate = ?, brand = ?, model = ?, year = ?, color = ?,
       fuel = ?, km = ?, notes = ?, photo = ? WHERE id = ? AND company_id = ?`,
      d.customerId,
      plate,
      d.brand,
      d.model,
      d.year,
      d.color,
      d.fuel,
      d.km,
      d.notes,
      checkPhoto(d.photo ?? cur.photo),
      c.req.param("id"),
      s.company.id,
    );
    return c.json({ ok: true });
  });
  app.delete("/api/vehicles/:id", (c) => {
    const s = requireSession(deps, c);
    const used = db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM orders WHERE vehicle_id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    if ((used?.n ?? 0) > 0)
      throw new HttpError(
        409,
        "Esse veículo tem ordem de serviço; o histórico dele é mantido.",
      );
    db.run(
      "DELETE FROM vehicles WHERE id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    return c.json({ ok: true });
  });
  app.get("/api/vehicles/:id/history", (c) => {
    const s = requireSession(deps, c);
    const vehicle = db.get(
      `SELECT v.id, v.customer_id AS customerId, c.name AS customerName, v.plate, v.brand, v.model,
       v.year, v.color, v.fuel, v.km, v.notes, v.photo
       FROM vehicles v JOIN customers c ON c.id = v.customer_id
       WHERE v.id = ? AND v.company_id = ?`,
      c.req.param("id"),
      s.company.id,
    );
    if (!vehicle)
      throw new HttpError(404, "Veículo não encontrado nesta oficina.");
    const orders = db.all(
      `SELECT o.id, o.number, o.status, o.complaint, o.km, o.discount_cents AS discountCents,
       o.created_at AS createdAt, o.delivered_at AS deliveredAt,
       COALESCE((SELECT SUM(qty * unit_price_cents) FROM order_items WHERE order_id = o.id), 0) AS subtotalCents,
       COALESCE((SELECT SUM(amount_cents) FROM charges WHERE purpose = 'order' AND ref_id = o.id AND status = 'paid'), 0) AS paidCents
       FROM orders o WHERE o.vehicle_id = ? AND o.company_id = ? ORDER BY o.number DESC`,
      c.req.param("id"),
      s.company.id,
    );
    return c.json({ vehicle, orders });
  });

  app.get("/api/parts", (c) => {
    const s = requireSession(deps, c);
    const q = c.req.query("q") ?? "";
    const parts = db
      .all<{ name: string; sku: string; brand: string }>(
        `SELECT id, name, sku, brand, stock, min_stock AS minStock, cost_cents AS costCents,
         price_cents AS priceCents, photo, created_at AS createdAt
         FROM parts WHERE company_id = ? ORDER BY name`,
        s.company.id,
      )
      .filter((row) => matchesText(q, [row.name, row.sku, row.brand]));
    if (c.req.query("options"))
      return c.json({ parts: parts.map((row) => ({ ...row, photo: "" })) });
    return c.json({ parts: parts.slice(0, 400) });
  });
  app.post("/api/parts", async (c) => {
    const s = requireSession(deps, c);
    const d = partSchema.parse(await body(c));
    const pid = id("prt");
    db.run(
      `INSERT INTO parts (id, company_id, name, sku, brand, stock, min_stock, cost_cents, price_cents, photo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      pid,
      s.company.id,
      d.name.trim(),
      d.sku,
      d.brand,
      d.stock,
      d.minStock,
      d.costCents,
      d.priceCents,
      checkPhoto(d.photo),
      nowIso(),
    );
    return c.json({ id: pid }, 201);
  });
  app.put("/api/parts/:id", async (c) => {
    const s = requireSession(deps, c);
    const d = partSchema.parse(await body(c));
    const cur = db.get<{ photo: string }>(
      "SELECT photo FROM parts WHERE id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    if (!cur) throw new HttpError(404, "Peça não encontrada no estoque.");
    db.run(
      `UPDATE parts SET name = ?, sku = ?, brand = ?, stock = ?, min_stock = ?, cost_cents = ?,
       price_cents = ?, photo = ? WHERE id = ? AND company_id = ?`,
      d.name.trim(),
      d.sku,
      d.brand,
      d.stock,
      d.minStock,
      d.costCents,
      d.priceCents,
      checkPhoto(d.photo ?? cur.photo),
      c.req.param("id"),
      s.company.id,
    );
    return c.json({ ok: true });
  });
  app.delete("/api/parts/:id", (c) => {
    const s = requireSession(deps, c);
    const used = db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM order_items WHERE part_id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    if ((used?.n ?? 0) > 0)
      throw new HttpError(
        409,
        "Essa peça já entrou numa ordem; o registro não pode ser apagado.",
      );
    db.run(
      "DELETE FROM parts WHERE id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    return c.json({ ok: true });
  });
}
