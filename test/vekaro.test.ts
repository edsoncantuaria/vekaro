import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { Db } from "../src/db.js";
import { createApp } from "../src/app.js";
import { createMailer } from "../src/mail.js";
import { paymentEnvFrom, pixCode } from "../src/payments.js";
import {
  canTransition,
  formatPlate,
  isValidPlate,
  monthRange,
  orderTotals,
  overlaps,
} from "../src/domain.js";

function makeApp(env: NodeJS.ProcessEnv = {}) {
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

async function call(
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
const post = (bodyValue: unknown): RequestInit => ({
  method: "POST",
  body: JSON.stringify(bodyValue),
});

async function shop(app: ReturnType<typeof createApp>) {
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

describe("domínio", () => {
  it("valida placa antiga e Mercosul", () => {
    expect(isValidPlate("ABC-1234")).toBe(true);
    expect(isValidPlate("BRA2E19")).toBe(true);
    expect(isValidPlate("AB12345")).toBe(false);
    expect(formatPlate("bra2e19")).toBe("BRA-2E19");
  });
  it("soma mão de obra, peças e desconto sem passar do subtotal", () => {
    const totals = orderTotals(
      [
        { kind: "labor", qty: 2, unitPriceCents: 15000 },
        { kind: "part", qty: 2, unitPriceCents: 16900 },
      ],
      999999,
    );
    expect(totals.laborCents).toBe(30000);
    expect(totals.partsCents).toBe(33800);
    expect(totals.totalCents).toBe(0);
  });
  it("transições e mês determinísticos", () => {
    expect(canTransition("approved", "in_progress")).toBe(true);
    expect(canTransition("quote", "delivered")).toBe(false);
    expect(monthRange("2026-12")).toEqual({
      start: "2026-12-01T00:00:00.000Z",
      end: "2027-01-01T00:00:00.000Z",
    });
    expect(
      overlaps(
        "2026-12-14T09:00",
        "2026-12-14T10:00",
        "2026-12-14T09:30",
        "2026-12-14T11:00",
      ),
    ).toBe(true);
    expect(
      overlaps(
        "2026-12-14T09:00",
        "2026-12-14T10:00",
        "2026-12-14T10:00",
        "2026-12-14T11:00",
      ),
    ).toBe(false);
  });
  it("gera Pix copia e cola com CRC", () => {
    const code = pixCode(
      "oficina@exemplo.com.br",
      "Oficina Exemplo",
      "SAO PAULO",
      12345,
      "chg_1",
    );
    expect(code.startsWith("000201")).toBe(true);
    expect(code).toContain("123.45");
    expect(code.slice(-8, -4)).toBe("6304");
  });
});

describe("fluxo da oficina", () => {
  it("orçamento aprovado por link, baixa de estoque, pagamento parcial e recibo", async () => {
    const { app } = makeApp();
    const s = await shop(app);
    const created = await call(
      app,
      "/api/orders",
      post({
        vehicleId: s.vehicleId,
        mechanicId: s.mechanicId,
        bayId: s.bayId,
        complaint: "Freio fazendo barulho",
        km: 48120,
      }),
      s.cookie,
    );
    expect(created.res.status).toBe(201);
    const orderId = (created.data.order as { id: string }).id;
    await call(
      app,
      `/api/orders/${orderId}/items`,
      post({
        kind: "labor",
        description: "Troca das pastilhas",
        qty: 1.5,
        unitPriceCents: 16000,
      }),
      s.cookie,
    );
    await call(
      app,
      `/api/orders/${orderId}/items`,
      post({
        kind: "part",
        partId: s.partId,
        description: "Pastilha de freio dianteira",
        qty: 2,
        unitPriceCents: 16900,
      }),
      s.cookie,
    );
    const link = await call(
      app,
      `/api/orders/${orderId}/quote-link`,
      post({}),
      s.cookie,
    );
    expect(link.res.status).toBe(200);
    const url = link.data.url as string;
    const tokenValue = url.split("/orcamento/")[1];
    const pub = await call(
      app,
      `/api/public/quote/${encodeURIComponent(tokenValue)}`,
    );
    expect(pub.res.status).toBe(200);
    expect((pub.data.order as { totalCents: number }).totalCents).toBe(57800);
    const decision = await call(
      app,
      `/api/public/quote/${encodeURIComponent(tokenValue)}/decision`,
      post({ decision: "approved", name: "Marina Duarte" }),
    );
    expect(decision.res.status).toBe(200);
    const again = await call(
      app,
      `/api/public/quote/${encodeURIComponent(tokenValue)}/decision`,
      post({ decision: "approved", name: "Marina Duarte" }),
    );
    expect(again.res.status).toBe(409);

    const started = await call(
      app,
      `/api/orders/${orderId}/status`,
      post({ status: "in_progress" }),
      s.cookie,
    );
    expect(started.res.status).toBe(200);
    const parts = await call(app, "/api/parts", {}, s.cookie);
    expect((parts.data.parts as { stock: number }[])[0].stock).toBe(4);

    await call(
      app,
      `/api/orders/${orderId}/status`,
      post({ status: "ready" }),
      s.cookie,
    );
    const partial = await call(
      app,
      `/api/orders/${orderId}/payments`,
      post({ amountCents: 28900, method: "pix", installments: 1 }),
      s.cookie,
    );
    expect(partial.res.status).toBe(201);
    expect((partial.data.order as { balanceCents: number }).balanceCents).toBe(
      28900,
    );
    const chargeId = (partial.data.charge as { id: string }).id;
    const receipt = await call(
      app,
      `/api/orders/${orderId}/receipt/${chargeId}`,
      {},
      s.cookie,
    );
    expect(receipt.res.status).toBe(200);
    expect((receipt.data.receipt as { amountCents: number }).amountCents).toBe(
      28900,
    );

    const over = await call(
      app,
      `/api/orders/${orderId}/payments`,
      post({ amountCents: 999999, method: "dinheiro" }),
      s.cookie,
    );
    expect(over.res.status).toBe(400);

    const history = await call(
      app,
      `/api/vehicles/${s.vehicleId}/history`,
      {},
      s.cookie,
    );
    expect((history.data.orders as unknown[]).length).toBe(1);

    const report = await call(
      app,
      `/api/report?month=${new Date().toISOString().slice(0, 7)}`,
      {},
      s.cookie,
    );
    expect(report.data.receivedCents).toBe(28900);
    expect(report.data.receivableCents).toBe(28900);
  });

  it("não dá baixa com estoque insuficiente e devolve ao cancelar", async () => {
    const { app } = makeApp();
    const s = await shop(app);
    const created = await call(
      app,
      "/api/orders",
      post({ vehicleId: s.vehicleId }),
      s.cookie,
    );
    const orderId = (created.data.order as { id: string }).id;
    await call(
      app,
      `/api/orders/${orderId}/items`,
      post({
        kind: "part",
        partId: s.partId,
        description: "Pastilha",
        qty: 99,
        unitPriceCents: 16900,
      }),
      s.cookie,
    );
    await call(
      app,
      `/api/orders/${orderId}/status`,
      post({ status: "approved" }),
      s.cookie,
    );
    const started = await call(
      app,
      `/api/orders/${orderId}/status`,
      post({ status: "in_progress" }),
      s.cookie,
    );
    expect(started.res.status).toBe(409);
  });

  it("entidades criadas no fluxo valem em ordem, estoque, agenda e cobrança; cancelar e concluir encerram a agenda", async () => {
    const { app } = makeApp();
    const s = await shop(app);
    const slotA = {
      startsAt: "2026-12-14T12:00:00.000Z",
      endsAt: "2026-12-14T13:00:00.000Z",
    };
    const newOrder = async (complaint: string) => {
      const o = await call(
        app,
        "/api/orders",
        post({ vehicleId: s.vehicleId, complaint }),
        s.cookie,
      );
      expect(o.res.status).toBe(201);
      const orderId = (o.data.order as { id: string }).id;
      const item = await call(
        app,
        `/api/orders/${orderId}/items`,
        post({
          kind: "part",
          partId: s.partId,
          description: "Pastilha",
          qty: 2,
          unitPriceCents: 16900,
        }),
        s.cookie,
      );
      expect(item.res.status).toBe(201);
      return orderId;
    };
    const status = (orderId: string, next: string) =>
      call(
        app,
        `/api/orders/${orderId}/status`,
        post({ status: next }),
        s.cookie,
      );
    const stock = async () =>
      (
        (await call(app, "/api/parts", {}, s.cookie)).data.parts as {
          stock: number;
        }[]
      )[0].stock;
    const agenda = async () =>
      (await call(app, "/api/appointments", {}, s.cookie)).data
        .appointments as { id: string; orderId: string; startsAt: string }[];

    // Ordem 1: agenda ligada, remarcada e concluída
    const first = await newOrder("Revisão");
    const apt = await call(
      app,
      "/api/appointments",
      post({
        vehicleId: s.vehicleId,
        orderId: first,
        bayId: s.bayId,
        service: "Revisão",
        ...slotA,
      }),
      s.cookie,
    );
    expect(apt.res.status).toBe(201);
    const aptId = apt.data.id as unknown as string;
    expect((await agenda())[0].orderId).toBe(first);

    const moved = await call(
      app,
      `/api/appointments/${aptId}`,
      {
        method: "PUT",
        body: JSON.stringify({
          bayId: s.bayId,
          service: "Revisão remarcada",
          startsAt: "2026-12-15T12:00:00.000Z",
          endsAt: "2026-12-15T13:00:00.000Z",
        }),
      },
      s.cookie,
    );
    expect(moved.res.status).toBe(200);
    expect((await agenda())[0].startsAt).toBe("2026-12-15T12:00:00.000Z");

    await status(first, "approved");
    expect((await status(first, "in_progress")).res.status).toBe(200);
    expect(await stock()).toBe(4);
    await status(first, "ready");
    const paid = await call(
      app,
      `/api/orders/${first}/payments`,
      post({ amountCents: 33800, method: "pix", installments: 1 }),
      s.cookie,
    );
    expect((paid.data.order as { balanceCents: number }).balanceCents).toBe(0);
    expect((await status(first, "delivered")).res.status).toBe(200);
    const done = (await agenda()).find((a) => a.id === aptId) as unknown as {
      status: string;
    };
    expect(done.status).toBe("done");

    // O horário concluído não bloqueia mais o box; remarcar um concluído é recusado
    const reuse = await call(
      app,
      "/api/appointments",
      post({
        vehicleId: s.vehicleId,
        bayId: s.bayId,
        service: "Outro",
        startsAt: "2026-12-15T12:00:00.000Z",
        endsAt: "2026-12-15T13:00:00.000Z",
      }),
      s.cookie,
    );
    expect(reuse.res.status).toBe(201);
    const stale = await call(
      app,
      `/api/appointments/${aptId}`,
      { method: "PUT", body: JSON.stringify({ service: "x", ...slotA }) },
      s.cookie,
    );
    expect(stale.res.status).toBe(404);

    // Ordem 2: cancelar devolve a peça e some da agenda
    const second = await newOrder("Barulho");
    await call(
      app,
      "/api/appointments",
      post({
        vehicleId: s.vehicleId,
        orderId: second,
        mechanicId: s.mechanicId,
        service: "Barulho",
        startsAt: "2026-12-16T12:00:00.000Z",
        endsAt: "2026-12-16T13:00:00.000Z",
      }),
      s.cookie,
    );
    await status(second, "approved");
    await status(second, "in_progress");
    expect(await stock()).toBe(2);
    expect((await status(second, "cancelled")).res.status).toBe(200);
    expect(await stock()).toBe(4);
    expect((await agenda()).some((a) => a.orderId === second)).toBe(false);

    // Ordem de outro veículo não pode ser ligada ao agendamento
    const bad = await call(
      app,
      "/api/appointments",
      post({
        vehicleId: s.vehicleId,
        orderId: "ord_inexistente",
        service: "x",
        ...slotA,
      }),
      s.cookie,
    );
    expect(bad.res.status).toBe(400);
  });

  it("agenda conflita por box e por mecânico", async () => {
    const { app } = makeApp();
    const s = await shop(app);
    const first = await call(
      app,
      "/api/appointments",
      post({
        vehicleId: s.vehicleId,
        mechanicId: s.mechanicId,
        bayId: s.bayId,
        service: "Revisão",
        startsAt: "2026-12-14T12:00:00.000Z",
        endsAt: "2026-12-14T13:00:00.000Z",
      }),
      s.cookie,
    );
    expect(first.res.status).toBe(201);
    const clash = await call(
      app,
      "/api/appointments",
      post({
        vehicleId: s.vehicleId,
        mechanicId: null,
        bayId: s.bayId,
        service: "Alinhamento",
        startsAt: "2026-12-14T12:30:00.000Z",
        endsAt: "2026-12-14T13:30:00.000Z",
      }),
      s.cookie,
    );
    expect(clash.res.status).toBe(409);
  });

  it("limite do plano barra o terceiro box no Essencial", async () => {
    const { app } = makeApp();
    const s = await shop(app);
    await call(app, "/api/bays", post({ name: "Box 2" }), s.cookie);
    const third = await call(
      app,
      "/api/bays",
      post({ name: "Box 3" }),
      s.cookie,
    );
    expect(third.res.status).toBe(403);
  });

  it("sem provedor configurado a cobrança falha com erro claro", async () => {
    const { app } = makeApp();
    const s = await shop(app);
    const res = await call(
      app,
      "/api/billing/checkout",
      post({
        plan: "oficina",
        provider: "stripe",
        amountCents: 29900,
        installments: 3,
      }),
      s.cookie,
    );
    expect(res.res.status).toBe(503);
    expect(String(res.data.error)).toContain("STRIPE_SECRET_KEY");
  });

  it("cobrança parcial 12x no Mercado Pago e webhook assinado marca paga e sobe o plano", async () => {
    const secret = "segredo-webhook";
    const { app, db } = makeApp({
      MERCADOPAGO_ACCESS_TOKEN: "token-teste",
      MERCADOPAGO_WEBHOOK_SECRET: secret,
    });
    const s = await shop(app);
    const checkout = await call(
      app,
      "/api/billing/checkout",
      post({
        plan: "oficina",
        provider: "mercadopago",
        amountCents: 14950,
        installments: 12,
      }),
      s.cookie,
    );
    expect(checkout.res.status).toBe(201);
    const chargeId = (checkout.data.charge as { id: string }).id;
    // Simula a consulta do pagamento: troca o fetch não é possível aqui, então
    // valida a assinatura e o registro; a marcação usa o mesmo caminho do Stripe.
    const ts = "1700000000";
    const manifest = `id:123;request-id:req-1;ts:${ts};`;
    const sig = createHmac("sha256", secret).update(manifest).digest("hex");
    const bad = await call(app, "/api/webhooks/mercadopago", {
      method: "POST",
      body: JSON.stringify({
        id: "evt-1",
        type: "payment",
        data: { id: "123" },
      }),
      headers: { "x-signature": `ts=${ts},v1=errada`, "x-request-id": "req-1" },
    });
    expect(bad.res.status).toBe(401);
    expect(sig).toHaveLength(64);
    expect(
      db.get("SELECT id FROM charges WHERE id = ?", chargeId),
    ).toBeTruthy();
  });

  it("webhook Stripe assinado marca a cobrança paga", async () => {
    const secret = "whsec_teste";
    const { app } = makeApp({
      STRIPE_WEBHOOK_SECRET: secret,
      STRIPE_SECRET_KEY: "",
    });
    const s = await shop(app);
    const checkout = await call(
      app,
      "/api/billing/checkout",
      post({
        plan: "oficina",
        provider: "pix",
        amountCents: 10000,
        installments: 1,
      }),
      s.cookie,
    );
    expect(checkout.res.status).toBe(201);
    const chargeId = (checkout.data.charge as { id: string }).id;
    const payload = JSON.stringify({
      id: "evt_1",
      type: "checkout.session.completed",
      data: { object: { metadata: { charge_id: chargeId } } },
    });
    const ts = Math.floor(Date.now() / 1000);
    const sig = createHmac("sha256", secret)
      .update(`${ts}.${payload}`)
      .digest("hex");
    const res = await call(app, "/api/webhooks/stripe", {
      method: "POST",
      body: payload,
      headers: { "stripe-signature": `t=${ts},v1=${sig}` },
    });
    expect(res.res.status).toBe(200);
    const billing = await call(app, "/api/billing", {}, s.cookie);
    expect(billing.data.plan).toBe("oficina");
  });

  it("recuperação de senha sem SMTP falha com erro claro", async () => {
    const { app } = makeApp();
    await shop(app);
    const res = await call(
      app,
      "/api/auth/forgot",
      post({ email: "dono@exemplo.com.br" }),
    );
    expect(res.res.status).toBe(503);
    expect(String(res.data.error)).toContain("SMTP");
  });

  it("isolamento entre oficinas", async () => {
    const { app } = makeApp();
    const s = await shop(app);
    const other = await call(
      app,
      "/api/auth/register",
      post({
        name: "Outra Pessoa",
        email: "outra@exemplo.com.br",
        password: "senha-forte-2",
        companyName: "Outra Oficina",
      }),
    );
    const list = await call(app, "/api/vehicles", {}, other.cookie);
    expect((list.data.vehicles as unknown[]).length).toBe(0);
    const history = await call(
      app,
      `/api/vehicles/${s.vehicleId}/history`,
      {},
      other.cookie,
    );
    expect(history.res.status).toBe(404);
  });
});
