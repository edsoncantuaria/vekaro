import type { Hono } from "hono";
import { z } from "zod";
import { body, requireSession, type AppDeps } from "./context.js";
import { planOf } from "./routes-shop.js";
import { HttpError, checkPhoto, id, nowIso } from "./util.js";

const str = (max: number) => z.string().max(max).default("");
const mechanicSchema = z.object({
  name: z.string().min(2).max(160),
  specialty: str(120),
  phone: str(40),
  photo: z.string().optional(),
  active: z.boolean().default(true),
});
const baySchema = z.object({ name: z.string().min(1).max(80), kind: str(80) });

/** Mecânicos e boxes, com os limites do plano. */
export function registerTeamRoutes(app: Hono, deps: AppDeps) {
  const db = deps.db;

  function assertMechanicSlot(company: { id: string; plan: string }) {
    const plan = planOf(company.plan);
    const n =
      db.get<{ n: number }>(
        "SELECT COUNT(*) AS n FROM mechanics WHERE company_id = ? AND active = 1",
        company.id,
      )?.n ?? 0;
    if (n >= plan.mechanics)
      throw new HttpError(
        403,
        `O plano ${plan.name} aceita ${plan.mechanics} mecânicos ativos; suba de plano para cadastrar mais.`,
      );
  }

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
    if (d.active) assertMechanicSlot(s.company);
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
    const cur = db.get<{ photo: string; active: number }>(
      "SELECT photo, active FROM mechanics WHERE id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    if (!cur) throw new HttpError(404, "Mecânico não encontrado na equipe.");
    if (d.active && !cur.active) assertMechanicSlot(s.company);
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
        `O plano ${plan.name} aceita ${plan.bays} boxes; suba de plano para cadastrar mais.`,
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
    if (
      db.get(
        "SELECT id FROM appointments WHERE bay_id = ? AND company_id = ? AND status = 'booked'",
        c.req.param("id"),
        s.company.id,
      )
    )
      throw new HttpError(
        409,
        "Esse box tem agendamento em aberto; remarque ou cancele antes de apagar.",
        "errBayBooked",
      );
    db.run(
      "DELETE FROM bays WHERE id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    return c.json({ ok: true });
  });
}
