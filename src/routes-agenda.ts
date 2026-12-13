import type { Hono } from "hono";
import { z } from "zod";
import { overlaps } from "./domain.js";
import { body, requireSession, type AppDeps } from "./context.js";
import { HttpError, id, nowIso } from "./util.js";

const str = (max: number) => z.string().max(max).default("");

export function registerAgendaRoutes(app: Hono, deps: AppDeps) {
  const db = deps.db;
  app.get("/api/appointments", (c) => {
    const s = requireSession(deps, c);
    const from = c.req.query("from") ?? "";
    const to = c.req.query("to") ?? "9999";
    return c.json({
      appointments: db.all(
        `SELECT a.id, a.vehicle_id AS vehicleId, v.plate, v.brand, v.model,
         cu.name AS customerName, a.mechanic_id AS mechanicId, m.name AS mechanicName,
         a.bay_id AS bayId, b.name AS bayName, a.order_id AS orderId, a.service,
         a.starts_at AS startsAt, a.ends_at AS endsAt, a.status
         FROM appointments a
         JOIN vehicles v ON v.id = a.vehicle_id
         JOIN customers cu ON cu.id = v.customer_id
         LEFT JOIN mechanics m ON m.id = a.mechanic_id
         LEFT JOIN bays b ON b.id = a.bay_id
         WHERE a.company_id = ? AND a.starts_at >= ? AND a.starts_at < ? AND a.status != 'cancelled'
         ORDER BY a.starts_at LIMIT 400`,
        s.company.id,
        from,
        to,
      ),
    });
  });
  app.post("/api/appointments", async (c) => {
    const s = requireSession(deps, c);
    const d = z
      .object({
        vehicleId: z.string().min(3),
        mechanicId: z.string().nullable().default(null),
        bayId: z.string().nullable().default(null),
        service: str(240),
        startsAt: z.string().min(10),
        endsAt: z.string().min(10),
      })
      .parse(await body(c));
    if (d.endsAt <= d.startsAt)
      throw new HttpError(
        400,
        "Meu horário de fim precisa ser depois do início.",
      );
    if (
      !db.get(
        "SELECT id FROM vehicles WHERE id = ? AND company_id = ?",
        d.vehicleId,
        s.company.id,
      )
    )
      throw new HttpError(400, "Escolha um veículo da minha oficina.");
    const clash = db.all<{
      bayId: string | null;
      mechanicId: string | null;
      startsAt: string;
      endsAt: string;
    }>(
      `SELECT bay_id AS bayId, mechanic_id AS mechanicId, starts_at AS startsAt, ends_at AS endsAt
       FROM appointments WHERE company_id = ? AND status = 'booked' AND starts_at < ? AND ends_at > ?`,
      s.company.id,
      d.endsAt,
      d.startsAt,
    );
    for (const other of clash) {
      if (!overlaps(d.startsAt, d.endsAt, other.startsAt, other.endsAt))
        continue;
      if (d.bayId && other.bayId === d.bayId)
        throw new HttpError(
          409,
          "Esse box já está ocupado nesse horário na minha agenda.",
        );
      if (d.mechanicId && other.mechanicId === d.mechanicId)
        throw new HttpError(
          409,
          "Esse mecânico já está ocupado nesse horário na minha agenda.",
        );
    }
    const aid = id("apt");
    db.run(
      `INSERT INTO appointments (id, company_id, vehicle_id, mechanic_id, bay_id, service, starts_at, ends_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      aid,
      s.company.id,
      d.vehicleId,
      d.mechanicId,
      d.bayId,
      d.service,
      d.startsAt,
      d.endsAt,
      nowIso(),
    );
    return c.json({ id: aid }, 201);
  });
  app.delete("/api/appointments/:id", (c) => {
    const s = requireSession(deps, c);
    db.run(
      "UPDATE appointments SET status = 'cancelled' WHERE id = ? AND company_id = ?",
      c.req.param("id"),
      s.company.id,
    );
    return c.json({ ok: true });
  });
}
