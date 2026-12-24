import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";

const PORT = 4184;
const BASE = `http://127.0.0.1:${PORT}`;
rmSync("/tmp/vekaro-shots.db", { force: true });
rmSync("/tmp/vekaro-shots.db-wal", { force: true });
rmSync("/tmp/vekaro-shots.db-shm", { force: true });
mkdirSync("capturas", { recursive: true });

const server = spawn("node", ["dist/main.js"], {
  env: {
    ...process.env,
    PORT: String(PORT),
    VEKARO_DB: "/tmp/vekaro-shots.db",
    PIX_KEY: "oficina@exemplo.com.br",
    APP_URL: BASE,
  },
  stdio: "inherit",
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch {
      /* sobe ainda */
    }
    await sleep(500);
  }
  throw new Error("servidor não subiu");
}

let cookie = "";
async function api(path, bodyValue, method = "POST") {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: bodyValue ? JSON.stringify(bodyValue) : undefined,
  });
  const setCookie = res.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0];
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${path}: ${res.status} ${data.error ?? ""}`);
  return data;
}

function photoDataUrl(page, hue, label) {
  return page.evaluate(
    ([h, text]) => {
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 420;
      const ctx = canvas.getContext("2d");
      const grad = ctx.createLinearGradient(0, 0, 640, 420);
      grad.addColorStop(0, `hsl(${h} 28% 72%)`);
      grad.addColorStop(1, `hsl(${h} 32% 46%)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 640, 420);
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = "600 44px sans-serif";
      ctx.fillText(text, 36, 372);
      return canvas.toDataURL("image/jpeg", 0.85);
    },
    [hue, label],
  );
}

try {
  await waitHealth();
  const browser = await chromium.launch();
  const seedPage = await browser.newPage();
  await seedPage.goto(BASE);
  const vehiclePhoto = await photoDataUrl(seedPage, 262, "BRA-2E19");
  const vehiclePhoto2 = await photoDataUrl(seedPage, 210, "FJK-4A08");
  const partPhoto = await photoDataUrl(seedPage, 28, "PF-2210");
  const facadePhoto = await photoDataUrl(seedPage, 262, "Oficina Exemplo");
  await seedPage.close();

  await api("/api/auth/register", {
    name: "Edson Exemplo",
    email: "capturas@vekaro.example.com",
    password: "senha-capturas-1",
    companyName: "Oficina Exemplo",
    locale: "pt-BR",
  });
  await api(
    "/api/company",
    {
      name: "Oficina Exemplo",
      document: "11.222.333/0001-81",
      phone: "(21) 99999-0000",
      address: "Rua das Oficinas, 120 — Rio de Janeiro/RJ",
      logo: "",
      photo: facadePhoto,
    },
    "PUT",
  );
  const marina = await api("/api/customers", {
    name: "Marina Duarte",
    phone: "(21) 98888-1111",
    email: "marina@exemplo.com.br",
    document: "529.982.247-25",
  });
  const roberto = await api("/api/customers", {
    name: "Roberto Sales",
    phone: "(21) 97777-2222",
    email: "roberto@exemplo.com.br",
  });
  const ana = await api("/api/customers", {
    name: "Ana Beatriz Lima",
    phone: "(21) 96666-3333",
    email: "ana@exemplo.com.br",
  });
  const toro = await api("/api/vehicles", {
    customerId: marina.id,
    plate: "BRA2E19",
    brand: "Fiat",
    model: "Toro Volcano",
    year: 2022,
    color: "Cinza",
    fuel: "Diesel",
    km: 48120,
    photo: vehiclePhoto,
  });
  const polo = await api("/api/vehicles", {
    customerId: roberto.id,
    plate: "FJK4A08",
    brand: "VW",
    model: "Polo Highline",
    year: 2021,
    color: "Branco",
    fuel: "Flex",
    km: 62340,
    photo: vehiclePhoto2,
  });
  const corolla = await api("/api/vehicles", {
    customerId: ana.id,
    plate: "QWE7H42",
    brand: "Toyota",
    model: "Corolla Altis",
    year: 2023,
    color: "Prata",
    fuel: "Híbrido",
    km: 21980,
  });
  const pastilha = await api("/api/parts", {
    name: "Pastilha de freio dianteira",
    sku: "PF-2210",
    brand: "Fras-le",
    stock: 4,
    minStock: 2,
    costCents: 8900,
    priceCents: 16900,
    photo: partPhoto,
  });
  const filtro = await api("/api/parts", {
    name: "Filtro de óleo",
    sku: "FO-1004",
    brand: "Tecfil",
    stock: 18,
    minStock: 6,
    costCents: 2400,
    priceCents: 5900,
  });
  await api("/api/parts", {
    name: "Correia dentada",
    sku: "CD-770",
    brand: "Gates",
    stock: 1,
    minStock: 2,
    costCents: 13200,
    priceCents: 28900,
  });
  const carlos = await api("/api/mechanics", {
    name: "Carlos Mecânico",
    specialty: "Freios e suspensão",
    phone: "(21) 95555-4444",
  });
  const julia = await api("/api/mechanics", {
    name: "Júlia Santos",
    specialty: "Injeção eletrônica",
    phone: "(21) 94444-5555",
  });
  const box1 = await api("/api/bays", { name: "Box 1", kind: "Elevador" });
  const box2 = await api("/api/bays", { name: "Box 2", kind: "Alinhamento" });

  const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
  tomorrow.setHours(9, 0, 0, 0);
  const promised = new Date(Date.now() + 2 * 24 * 3600 * 1000);
  promised.setHours(17, 0, 0, 0);

  async function makeOrder(
    vehicleId,
    mechanicId,
    bayId,
    complaint,
    items,
    flow,
  ) {
    const { order } = await api("/api/orders", {
      vehicleId,
      mechanicId,
      bayId,
      complaint,
      km: 48120,
      promisedAt: promised.toISOString(),
    });
    for (const item of items) await api(`/api/orders/${order.id}/items`, item);
    for (const status of flow)
      await api(`/api/orders/${order.id}/status`, { status });
    return order.id;
  }
  const order1 = await makeOrder(
    toro.id,
    carlos.id,
    box1.id,
    "Freio fazendo barulho ao parar",
    [
      {
        kind: "labor",
        description: "Troca das pastilhas e sangria do sistema",
        qty: 1.5,
        unitPriceCents: 16000,
      },
      {
        kind: "part",
        partId: pastilha.id,
        description: "Pastilha de freio dianteira",
        qty: 2,
        unitPriceCents: 16900,
      },
    ],
    ["approved", "in_progress"],
  );
  await api(`/api/orders/${order1}/payments`, {
    amountCents: 28900,
    method: "pix",
    installments: 1,
  });
  const order2 = await makeOrder(
    polo.id,
    julia.id,
    box2.id,
    "Luz da injeção acesa e perda de força",
    [
      {
        kind: "labor",
        description: "Diagnóstico eletrônico e limpeza de bicos",
        qty: 2,
        unitPriceCents: 18000,
      },
      {
        kind: "part",
        partId: filtro.id,
        description: "Filtro de óleo",
        qty: 1,
        unitPriceCents: 5900,
      },
    ],
    [],
  );
  const quote = await api(`/api/orders/${order2}/quote-link`, {});
  await makeOrder(
    corolla.id,
    carlos.id,
    box1.id,
    "Revisão de 20 mil km",
    [
      {
        kind: "labor",
        description: "Revisão programada completa",
        qty: 3,
        unitPriceCents: 17000,
      },
      {
        kind: "part",
        partId: filtro.id,
        description: "Filtro de óleo",
        qty: 1,
        unitPriceCents: 5900,
      },
    ],
    ["approved", "in_progress", "ready"],
  );
  await api("/api/appointments", {
    vehicleId: polo.id,
    mechanicId: julia.id,
    bayId: box2.id,
    service: "Diagnóstico da injeção",
    startsAt: tomorrow.toISOString(),
    endsAt: new Date(tomorrow.getTime() + 2 * 3600 * 1000).toISOString(),
  });
  await api("/api/appointments", {
    vehicleId: toro.id,
    mechanicId: carlos.id,
    bayId: box1.id,
    service: "Entrega e teste de rodagem",
    startsAt: new Date(tomorrow.getTime() + 4 * 3600 * 1000).toISOString(),
    endsAt: new Date(tomorrow.getTime() + 5 * 3600 * 1000).toISOString(),
  });

  async function shot(name, width, height, setup) {
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await setup(page);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `capturas/${name}-${width}.png` });
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth + 1,
    );
    process.stdout.write(
      `${name}-${width}.png overflow=${overflow} erros=${errors.length}\n`,
    );
    await context.close();
  }
  async function login(page) {
    await page.goto(BASE);
    await page
      .getByRole("button", { name: "Entrar na oficina" })
      .first()
      .click();
    await page.getByLabel("E-mail").fill("capturas@vekaro.example.com");
    await page.getByLabel("Senha").fill("senha-capturas-1");
    await page
      .getByRole("button", { name: "Entrar na oficina" })
      .last()
      .click();
    await page.getByRole("heading", { name: "Ordens" }).waitFor();
  }

  for (const [width, height] of [
    [1440, 900],
    [1366, 768],
    [768, 1024],
    [390, 844],
  ]) {
    await shot("landing", width, height, async (page) => {
      await page.goto(BASE);
      await page.getByRole("heading", { name: /Ordem aberta/ }).waitFor();
    });
    await shot("ordens", width, height, async (page) => {
      await login(page);
      if (width >= 1100) {
        await page.getByText("BRA-2E19").first().click();
        await page.locator(".inspector").waitFor();
      }
    });
  }
  await shot("landing-ticket", 1440, 900, async (page) => {
    await page.goto(BASE);
    await page.getByRole("heading", { name: /Ordem aberta/ }).waitFor();
    await page.evaluate(() => {
      const section = document.querySelector(".yard-journey");
      const span = section.offsetHeight - window.innerHeight;
      window.scrollTo(0, section.offsetTop + span * 0.67);
    });
  });
  await shot("landing-planta", 1440, 900, async (page) => {
    await page.goto(BASE);
    await page.getByRole("heading", { name: /Ordem aberta/ }).waitFor();
    await page.locator(".yard-floor").scrollIntoViewIfNeeded();
    await page.evaluate(() =>
      document.querySelector(".yard-floor").scrollIntoView(),
    );
    await page.waitForTimeout(900);
  });
  await shot("agenda", 1440, 900, async (page) => {
    await login(page);
    await page.getByRole("button", { name: "Agenda" }).click();
    await page.getByText("Diagnóstico da injeção").waitFor();
  });
  await shot("estoque", 1440, 900, async (page) => {
    await login(page);
    await page.getByRole("button", { name: "Estoque" }).click();
    await page.getByText("Pastilha de freio dianteira").waitFor();
  });
  await shot("relatorio", 1440, 900, async (page) => {
    await login(page);
    await page.getByRole("button", { name: "Gestão" }).click();
    await page.getByRole("menuitem", { name: "Relatório do mês" }).click();
    await page.getByText("Recebido no mês").waitFor();
  });
  await shot("orcamento", 390, 844, async (page) => {
    await page.goto(quote.url.replace("http://localhost:4173", BASE));
    await page.getByText("Seu orçamento").waitFor();
  });
  await browser.close();
} finally {
  server.kill("SIGTERM");
}
