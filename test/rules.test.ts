import { describe, expect, it } from "vitest";
import {
  isAcceptableDocument,
  isValidDocument,
  matchesCode,
  matchesText,
} from "../src/br.js";
import {
  maskDocument,
  maskMoney,
  maskPhone,
  maskPlate,
  maskQuantity,
  telHref,
} from "../web/src/masks";
import { call, makeApp, post, shop } from "./helpers.js";

describe("dados brasileiros e máscaras", () => {
  it("valida CPF, CNPJ numérico e alfanumérico sem travar o que já estava salvo", () => {
    expect(isValidDocument("529.982.247-25")).toBe(true);
    expect(isValidDocument("11.222.333/0001-81")).toBe(true);
    expect(isValidDocument("12.ABC.345/01DE-35")).toBe(true);
    expect(isValidDocument("123.456.789-00")).toBe(false);
    expect(isValidDocument("111.111.111-11")).toBe(false);
    expect(isAcceptableDocument("123.456.789-00", "12345678900")).toBe(true);
    expect(isAcceptableDocument("", "12345678900")).toBe(true);
  });
  it("busca sem acento e por placa ou telefone com pontuação", () => {
    expect(matchesText("joao", ["João Silva"])).toBe(true);
    expect(matchesCode("BRA-2E19", "BRA2E19")).toBe(true);
    expect(matchesCode("(21) 9888", "21 98888-1111")).toBe(true);
    expect(matchesCode("Ana 1", "BRA2E19")).toBe(false);
  });
  it("formata telefone, documento, placa, valor e quantidade", () => {
    expect(maskPhone("+55 11 98765-4321")).toBe("(11) 98765-4321");
    expect(maskPhone("2133334444")).toBe("(21) 3333-4444");
    expect(maskPhone("+1 415 555 0100")).toBe("+1 415 555 0100");
    expect(telHref("(11) 98765-4321")).toBe("tel:+5511987654321");
    expect(maskDocument("52998224725")).toBe("529.982.247-25");
    expect(maskDocument("11222333000181")).toBe("11.222.333/0001-81");
    expect(maskPlate("abc1234")).toBe("ABC-1234");
    expect(maskPlate("bra2e19")).toBe("BRA2E19");
    expect(maskMoney("16900")).toBe("169,00");
    expect(maskMoney("1234567")).toBe("12.345,67");
    expect(maskQuantity("1.5")).toBe("1,5");
  });
});

describe("regras da oficina", () => {
  const list = async (
    app: ReturnType<typeof makeApp>["app"],
    path: string,
    key: string,
    cookie: string,
  ) =>
    (await call(app, path, {}, cookie)).data[key] as unknown as {
      id: string;
    }[];

  it("acha placa com hífen, telefone digitado de outro jeito e nome sem acento", async () => {
    const { app } = makeApp();
    const s = await shop(app);
    await call(app, "/api/orders", post({ vehicleId: s.vehicleId }), s.cookie);
    const found = async (path: string, key: string) =>
      (await list(app, path, key, s.cookie)).length;
    expect(await found("/api/vehicles?q=BRA-2E19", "vehicles")).toBe(1);
    expect(await found("/api/orders?q=bra-2e19", "orders")).toBe(1);
    expect(await found("/api/orders?q=%231", "orders")).toBe(1);
    expect(
      await found(
        `/api/customers?q=${encodeURIComponent("(21) 99999")}`,
        "customers",
      ),
    ).toBe(1);
    expect(await found("/api/mechanics", "mechanics")).toBe(1);
    expect(await found("/api/orders?balance=1", "orders")).toBe(0);
  });

  it("recusa documento inválido e referência de outra oficina", async () => {
    const { app } = makeApp();
    const s = await shop(app);
    const bad = await call(
      app,
      "/api/customers",
      post({ name: "Ana Lima", document: "123.456.789-00" }),
      s.cookie,
    );
    expect(bad.res.status).toBe(400);
    const order = await call(
      app,
      "/api/orders",
      post({ vehicleId: s.vehicleId, mechanicId: "mec_de_outra" }),
      s.cookie,
    );
    expect(order.res.status).toBe(400);
  });

  it("protege box agendado, conclui agendamento e não mexe em ordem fechada", async () => {
    const { app } = makeApp();
    const s = await shop(app);
    const booked = await call(
      app,
      "/api/appointments",
      post({
        vehicleId: s.vehicleId,
        bayId: s.bayId,
        startsAt: "2026-12-14T12:00:00.000Z",
        endsAt: "2026-12-14T13:00:00.000Z",
      }),
      s.cookie,
    );
    const remove = () =>
      call(app, `/api/bays/${s.bayId}`, { method: "DELETE" }, s.cookie);
    expect((await remove()).res.status).toBe(409);
    const done = await call(
      app,
      `/api/appointments/${booked.data.id}/done`,
      post({}),
      s.cookie,
    );
    expect(done.res.status).toBe(200);
    expect((await remove()).res.status).toBe(200);

    const created = await call(
      app,
      "/api/orders",
      post({ vehicleId: s.vehicleId }),
      s.cookie,
    );
    const orderId = (created.data.order as { id: string }).id;
    const item = await call(
      app,
      `/api/orders/${orderId}/items`,
      post({
        kind: "labor",
        description: "Revisão",
        qty: 1,
        unitPriceCents: 10000,
      }),
      s.cookie,
    );
    const itemId = (item.data.order as { items: { id: string }[] }).items[0].id;
    await call(
      app,
      `/api/orders/${orderId}/status`,
      post({ status: "cancelled" }),
      s.cookie,
    );
    const late = await call(
      app,
      `/api/orders/${orderId}/items/${itemId}`,
      { method: "DELETE" },
      s.cookie,
    );
    expect(late.res.status).toBe(409);
  });

  it("confirma Pix recebido uma única vez", async () => {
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
        kind: "labor",
        description: "Revisão",
        qty: 1,
        unitPriceCents: 10000,
      }),
      s.cookie,
    );
    const charge = await call(
      app,
      `/api/orders/${orderId}/charge`,
      post({ provider: "pix", amountCents: 10000, installments: 1 }),
      s.cookie,
    );
    const chargeId = (charge.data.charge as { id: string }).id;
    const confirm = () =>
      call(
        app,
        `/api/orders/${orderId}/charges/${chargeId}/confirm`,
        post({}),
        s.cookie,
      );
    const first = await confirm();
    expect((first.data.order as { balanceCents: number }).balanceCents).toBe(0);
    expect((await confirm()).res.status).toBe(404);
  });

  it("apagar um box solta as ordens dele, que continuam salváveis", async () => {
    const { app } = makeApp();
    const s = await shop(app);
    const bay = await call(
      app,
      "/api/bays",
      post({ name: "Box provisório" }),
      s.cookie,
    );
    const created = await call(
      app,
      "/api/orders",
      post({ vehicleId: s.vehicleId, bayId: bay.data.id }),
      s.cookie,
    );
    const orderId = (created.data.order as { id: string }).id;
    await call(
      app,
      `/api/bays/${String(bay.data.id)}`,
      { method: "DELETE" },
      s.cookie,
    );
    const read = await call(app, `/api/orders/${orderId}`, {}, s.cookie);
    expect((read.data.order as { bayId: string | null }).bayId).toBeNull();
  });

  it("os seletores recebem a lista inteira, sem fotos", async () => {
    const { app } = makeApp();
    const s = await shop(app);
    for (let i = 0; i < 301; i++)
      await call(
        app,
        "/api/customers",
        post({ name: `Cliente ${i}` }),
        s.cookie,
      );
    expect(
      await list(app, "/api/customers", "customers", s.cookie),
    ).toHaveLength(300);
    expect(
      await list(app, "/api/customers?options=1", "customers", s.cookie),
    ).toHaveLength(302);
  });
});
