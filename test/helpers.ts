import { expect } from "vitest";
import { Db } from "../src/db.js";
import { createApp } from "../src/app.js";
import { createMailer } from "../src/mail.js";
import { paymentEnvFrom } from "../src/payments.js";

export function makeApp(env: NodeJS.ProcessEnv = {}) {
  const db = new Db(":memory:");
  const app = createApp({
    db,
    mailer: createMailer(env),
    paymentEnv: paymentEnvFrom({ PIX_KEY: "oficina@exemplo.com.br", ...env }),
    fetchFn: async () =>
      new Response(
        JSON.stringify({ id: "pref_1", init_point: "https://mp.example/pay" }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    env,
  });
  return { app, db };
}

export async function call(
  app: ReturnType<typeof createApp>,
  path: string,
  init: RequestInit = {},
  cookie = "",
) {
  const res = await app.request(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
      ...(init.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, never>;
  return {
    res,
    data,
    cookie: res.headers.get("set-cookie")?.split(";")[0] ?? cookie,
  };
}
export const post = (bodyValue: unknown): RequestInit => ({
  method: "POST",
  body: JSON.stringify(bodyValue),
});

export async function shop(app: ReturnType<typeof createApp>) {
  const reg = await call(
    app,
    "/api/auth/register",
    post({
      name: "Edson Exemplo",
      email: "dono@exemplo.com.br",
      password: "senha-forte-1",
      companyName: "Oficina Exemplo",
      locale: "pt-BR",
    }),
  );
  expect(reg.res.status).toBe(201);
  const cookie = reg.cookie;
  const customer = await call(
    app,
    "/api/customers",
    post({
      name: "Marina Duarte",
      phone: "21999990000",
      email: "marina@exemplo.com.br",
    }),
    cookie,
  );
  const vehicle = await call(
    app,
    "/api/vehicles",
    post({
      customerId: customer.data.id,
      plate: "BRA2E19",
      brand: "Fiat",
      model: "Toro Volcano",
      year: 2022,
      km: 48120,
    }),
    cookie,
  );
  const part = await call(
    app,
    "/api/parts",
    post({
      name: "Pastilha de freio dianteira",
      sku: "PF-2210",
      stock: 6,
      minStock: 2,
      costCents: 8900,
      priceCents: 16900,
    }),
    cookie,
  );
  const mechanic = await call(
    app,
    "/api/mechanics",
    post({ name: "Carlos Mecânico", specialty: "Freios" }),
    cookie,
  );
  const bay = await call(
    app,
    "/api/bays",
    post({ name: "Box 1", kind: "Elevador" }),
    cookie,
  );
  return {
    cookie,
    customerId: customer.data.id as string,
    vehicleId: vehicle.data.id as string,
    partId: part.data.id as string,
    mechanicId: mechanic.data.id as string,
    bayId: bay.data.id as string,
  };
}
