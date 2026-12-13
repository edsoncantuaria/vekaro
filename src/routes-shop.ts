import type { Hono } from "hono";
import { z } from "zod";
import { PLANS, isPlan, isValidPlate, normalizePlate } from "./domain.js";
import { body, requireSession, type AppDeps } from "./context.js";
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
const mechanicSchema = z.object({
  name: z.string().min(2).max(160),
  specialty: str(120),
  phone: str(40),
  photo: z.string().optional(),
  active: z.boolean().default(true),
});
const baySchema = z.object({ name: z.string().min(1).max(80), kind: str(80) });

export function planOf(plan: string) {
  return PLANS[isPlan(plan) ? plan : "essencial"];
}

export function registerShopRoutes(app: Hono, deps: AppDeps) {
  const db = deps.db;

  app.get("/api/customers", (c) => {
    const s = requireSession(deps, c);
    const q = `%${(c.req.query("q") ?? "").trim()}%`;
    return c.json({
      customers: db.all(
        `SELECT id, name, document, phone, email, address, notes, photo, created_at AS createdAt
         FROM customers WHERE company_id = ? AND (name LIKE ? OR phone LIKE ? OR document LIKE ?)
         ORDER BY name LIMIT 300`,
        s.company.id,
        q,
        q,
        q,
      ),
    });
  });
  app.post("/api/customers", async (c) => {
    const s = requireSession(deps, c);
    const d = customerSchema.parse(await body(c));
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
    const cur = db.get<{ photo: string }>(
      "SELECT photo FROM customers WHERE id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    if (!cur)
      throw new HttpError(404, "Não achei esse cliente na minha oficina.");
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
        "Esse cliente tem veículo cadastrado; eu não apago o histórico dele.",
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
    const q = `%${(c.req.query("q") ?? "").trim().toUpperCase()}%`;
    return c.json({
      vehicles: db.all(
        `SELECT v.id, v.customer_id AS customerId, c.name AS customerName, v.plate, v.brand,
         v.model, v.year, v.color, v.fuel, v.km, v.notes, v.photo, v.created_at AS createdAt
         FROM vehicles v JOIN customers c ON c.id = v.customer_id
         WHERE v.company_id = ? AND (v.plate LIKE ? OR UPPER(v.model) LIKE ? OR UPPER(c.name) LIKE ?)
         ORDER BY c.name, v.plate LIMIT 300`,
        s.company.id,
        q,
        q,
        q,
      ),
    });
  });
  function saveVehicle(
    companyId: string,
    d: z.infer<typeof vehicleSchema>,
    existingId?: string,
  ) {
    if (!isValidPlate(d.plate))
      throw new HttpError(
        400,
        "Minha placa precisa ser ABC-1234 ou ABC1D23 (Mercosul).",
      );
    const customer = db.get(
      "SELECT id FROM customers WHERE id = ? AND company_id = ?",
      d.customerId,
      companyId,
    );
    if (!customer)
      throw new HttpError(
        400,
        "Escolha o dono do veículo entre os meus clientes.",
      );
    const plate = normalizePlate(d.plate);
    const clash = db.get<{ id: string }>(
      "SELECT id FROM vehicles WHERE company_id = ? AND plate = ?",
      companyId,
      plate,
    );
    if (clash && clash.id !== existingId)
      throw new HttpError(
        409,
        "Já tenho um veículo com essa placa na minha oficina.",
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
    if (!cur)
      throw new HttpError(404, "Não achei esse veículo na minha oficina.");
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
        "Esse veículo tem ordem de serviço; eu guardo o histórico dele.",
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
      throw new HttpError(404, "Não achei esse veículo na minha oficina.");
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
    const q = `%${(c.req.query("q") ?? "").trim()}%`;
    return c.json({
      parts: db.all(
        `SELECT id, name, sku, brand, stock, min_stock AS minStock, cost_cents AS costCents,
         price_cents AS priceCents, photo, created_at AS createdAt
         FROM parts WHERE company_id = ? AND (name LIKE ? OR sku LIKE ? OR brand LIKE ?)
         ORDER BY name LIMIT 400`,
        s.company.id,
        q,
        q,
        q,
      ),
    });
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
    if (!cur) throw new HttpError(404, "Não achei essa peça no meu estoque.");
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
        "Essa peça já entrou numa ordem; eu não apago o registro.",
      );
    db.run(
      "DELETE FROM parts WHERE id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    return c.json({ ok: true });
  });

  app.get("/api/mechanics", (c) => {
    const s = requireSession(deps, c);
    return c.json({
      mechanics: db.all(
        `SELECT id, name, specialty, phone, photo, active, created_at AS createdAt
         FROM mechanics WHERE company_id = ? ORDER BY name`,
        s.company.id,
      ),
    });
  });
  app.post("/api/mechanics", async (c) => {
    const s = requireSession(deps, c);
    const d = mechanicSchema.parse(await body(c));
    const plan = planOf(s.company.plan);
    const n =
      db.get<{ n: number }>(
        "SELECT COUNT(*) AS n FROM mechanics WHERE company_id = ? AND active = 1",
        s.company.id,
      )?.n ?? 0;
    if (d.active && n >= plan.mechanics)
      throw new HttpError(
        403,
        `Meu plano ${plan.name} aceita ${plan.mechanics} mecânicos ativos; suba de plano para cadastrar mais.`,
      );
    const mid = id("mec");
    db.run(
      `INSERT INTO mechanics (id, company_id, name, specialty, phone, photo, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      mid,
      s.company.id,
      d.name.trim(),
      d.specialty,
      d.phone,
      checkPhoto(d.photo),
      d.active ? 1 : 0,
      nowIso(),
    );
    return c.json({ id: mid }, 201);
  });
  app.put("/api/mechanics/:id", async (c) => {
    const s = requireSession(deps, c);
    const d = mechanicSchema.parse(await body(c));
    const cur = db.get<{ photo: string }>(
      "SELECT photo FROM mechanics WHERE id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    if (!cur)
      throw new HttpError(404, "Não achei esse mecânico na minha equipe.");
    db.run(
      `UPDATE mechanics SET name = ?, specialty = ?, phone = ?, photo = ?, active = ?
       WHERE id = ? AND company_id = ?`,
      d.name.trim(),
      d.specialty,
      d.phone,
      checkPhoto(d.photo ?? cur.photo),
      d.active ? 1 : 0,
      c.req.param("id"),
      s.company.id,
    );
    return c.json({ ok: true });
  });
  app.delete("/api/mechanics/:id", (c) => {
    const s = requireSession(deps, c);
    db.run(
      "UPDATE mechanics SET active = 0 WHERE id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    return c.json({ ok: true });
  });

  app.get("/api/bays", (c) => {
    const s = requireSession(deps, c);
    return c.json({
      bays: db.all(
        "SELECT id, name, kind, created_at AS createdAt FROM bays WHERE company_id = ? ORDER BY name",
        s.company.id,
      ),
    });
  });
  app.post("/api/bays", async (c) => {
    const s = requireSession(deps, c);
    const d = baySchema.parse(await body(c));
    const plan = planOf(s.company.plan);
    const n =
      db.get<{ n: number }>(
        "SELECT COUNT(*) AS n FROM bays WHERE company_id = ?",
        s.company.id,
      )?.n ?? 0;
    if (n >= plan.bays)
      throw new HttpError(
        403,
        `Meu plano ${plan.name} aceita ${plan.bays} boxes; suba de plano para cadastrar mais.`,
      );
    const bid = id("bay");
    db.run(
      "INSERT INTO bays (id, company_id, name, kind, created_at) VALUES (?, ?, ?, ?, ?)",
      bid,
      s.company.id,
      d.name.trim(),
      d.kind,
      nowIso(),
    );
    return c.json({ id: bid }, 201);
  });
  app.put("/api/bays/:id", async (c) => {
    const s = requireSession(deps, c);
    const d = baySchema.parse(await body(c));
    db.run(
      "UPDATE bays SET name = ?, kind = ? WHERE id = ? AND company_id = ?",
      d.name.trim(),
      d.kind,
      c.req.param("id"),
      s.company.id,
    );
    return c.json({ ok: true });
  });
  app.delete("/api/bays/:id", (c) => {
    const s = requireSession(deps, c);
    db.run(
      "DELETE FROM bays WHERE id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    return c.json({ ok: true });
  });
}
