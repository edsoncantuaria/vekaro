import { Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import { serveStatic } from "@hono/node-server/serve-static";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { PLANS, isPlan } from "./domain.js";
import {
  COOKIE,
  body,
  publicCompany,
  publicUser,
  requireSession,
  type AppDeps,
} from "./context.js";
import {
  CHARGE_COLS,
  createCharge,
  markChargePaid,
  recordWebhook,
} from "./payments.js";
import { assertDocument, registerShopRoutes } from "./routes-shop.js";
import { registerAgendaRoutes } from "./routes-agenda.js";
import { registerOrderRoutes } from "./routes-orders.js";
import { registerReportRoutes } from "./routes-report.js";
import { registerTeamRoutes } from "./routes-team.js";
import { registerOrderPaymentRoutes } from "./routes-order-payments.js";
import {
  HttpError,
  RateLimiter,
  checkPhoto,
  hashPassword,
  id,
  nowIso,
  sha256,
  slugify,
  token,
  verifyMpSignature,
  verifyPassword,
  verifyStripeSignature,
} from "./util.js";

const registerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(200),
  password: z.string().min(8).max(200),
  companyName: z.string().min(2).max(160),
  locale: z.enum(["pt-BR", "en", "es"]).default("pt-BR"),
});
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export function createApp(deps: AppDeps) {
  const app = new Hono();
  const authLimit = new RateLimiter(30, 15 * 60 * 1000);
  const env = deps.env ?? process.env;

  app.onError((err, c) => {
    if (err instanceof HttpError)
      return c.json({ error: err.message, code: err.code }, err.status as 400);
    if (err instanceof z.ZodError)
      return c.json(
        { error: "Confira os campos marcados e tente de novo." },
        400,
      );
    process.stderr.write(
      `erro: ${err instanceof Error ? err.message : String(err)}\n`,
    );
    return c.json({ error: "Algo falhou; tente de novo." }, 500);
  });

  app.get("/api/health", (c) => c.json({ ok: true, app: "vekaro" }));
  app.get("/api/plans", (c) => c.json({ plans: PLANS }));

  function startSession(
    c: Parameters<typeof setCookie>[0],
    userId: string,
    companyId: string,
  ) {
    const raw = token("ses");
    const expires = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
    deps.db.run(
      "INSERT INTO sessions (id, user_id, company_id, token_hash, expires_at) VALUES (?, ?, ?, ?, ?)",
      id("ses"),
      userId,
      companyId,
      sha256(raw),
      expires,
    );
    setCookie(c, COOKIE, raw, {
      httpOnly: true,
      sameSite: "Lax",
      path: "/",
      maxAge: 30 * 24 * 3600,
      secure: env.NODE_ENV === "production",
    });
  }

  app.post("/api/auth/register", async (c) => {
    if (!authLimit.check(c.req.header("x-forwarded-for") ?? "local"))
      throw new HttpError(
        429,
        "Muitas tentativas; espere um pouco e tente de novo.",
      );
    const data = registerSchema.parse(await body(c));
    const email = data.email.toLowerCase();
    if (deps.db.get("SELECT id FROM users WHERE email = ?", email))
      throw new HttpError(
        409,
        "Já existe conta com esse e-mail; entre com ele.",
      );
    const userId = id("usr");
    const companyId = id("cmp");
    let slug = slugify(data.companyName);
    if (deps.db.get("SELECT id FROM companies WHERE slug = ?", slug))
      slug = `${slug}-${companyId.slice(-5).toLowerCase()}`;
    deps.db.tx(() => {
      deps.db.run(
        "INSERT INTO users (id, name, email, password_hash, locale, created_at) VALUES (?, ?, ?, ?, ?, ?)",
        userId,
        data.name.trim(),
        email,
        hashPassword(data.password),
        data.locale,
        nowIso(),
      );
      deps.db.run(
        "INSERT INTO companies (id, owner_id, name, slug, plan, created_at) VALUES (?, ?, ?, ?, 'essencial', ?)",
        companyId,
        userId,
        data.companyName.trim(),
        slug,
        nowIso(),
      );
      deps.db.run(
        "INSERT INTO members (company_id, user_id, role) VALUES (?, ?, 'owner')",
        companyId,
        userId,
      );
    });
    startSession(c, userId, companyId);
    const user = deps.db.get<Parameters<typeof publicUser>[0]>(
      "SELECT id, name, email, password_hash AS passwordHash, avatar, locale, created_at AS createdAt FROM users WHERE id = ?",
      userId,
    );
    const company = deps.db.get<Parameters<typeof publicCompany>[0]>(
      "SELECT id, owner_id AS ownerId, name, slug, logo, photo, document, phone, address, plan, created_at AS createdAt FROM companies WHERE id = ?",
      companyId,
    );
    if (!user || !company)
      throw new HttpError(500, "Não foi possível abrir a oficina.");
    return c.json(
      { user: publicUser(user), company: publicCompany(company) },
      201,
    );
  });

  app.post("/api/auth/login", async (c) => {
    if (!authLimit.check(c.req.header("x-forwarded-for") ?? "local"))
      throw new HttpError(
        429,
        "Muitas tentativas; espere um pouco e tente de novo.",
      );
    const data = loginSchema.parse(await body(c));
    const user = deps.db.get<{ id: string; passwordHash: string }>(
      "SELECT id, password_hash AS passwordHash FROM users WHERE email = ?",
      data.email.toLowerCase(),
    );
    if (!user || !verifyPassword(data.password, user.passwordHash))
      throw new HttpError(401, "E-mail ou senha não conferem.");
    const member = deps.db.get<{ companyId: string }>(
      "SELECT company_id AS companyId FROM members WHERE user_id = ? ORDER BY rowid LIMIT 1",
      user.id,
    );
    if (!member) throw new HttpError(403, "Conta não ligada a uma oficina.");
    startSession(c, user.id, member.companyId);
    const fullUser = deps.db.get<Parameters<typeof publicUser>[0]>(
      "SELECT id, name, email, password_hash AS passwordHash, avatar, locale, created_at AS createdAt FROM users WHERE id = ?",
      user.id,
    );
    const company = deps.db.get<Parameters<typeof publicCompany>[0]>(
      "SELECT id, owner_id AS ownerId, name, slug, logo, photo, document, phone, address, plan, created_at AS createdAt FROM companies WHERE id = ?",
      member.companyId,
    );
    if (!fullUser || !company)
      throw new HttpError(500, "Não foi possível entrar na oficina.");
    return c.json({
      user: publicUser(fullUser),
      company: publicCompany(company),
    });
  });

  app.post("/api/auth/logout", (c) => {
    deleteCookie(c, COOKIE, { path: "/" });
    return c.json({ ok: true });
  });

  app.post("/api/auth/forgot", async (c) => {
    const data = z.object({ email: z.string().email() }).parse(await body(c));
    const user = deps.db.get<{ id: string; name: string }>(
      "SELECT id, name FROM users WHERE email = ?",
      data.email.toLowerCase(),
    );
    if (!user) return c.json({ ok: true });
    if (!deps.mailer.configured)
      throw new HttpError(
        503,
        "E-mail (SMTP) não configurado, então o link de recuperação não pode ser enviado. Configure SMTP_HOST e SMTP_FROM.",
      );
    const raw = token("rst");
    deps.db.run(
      "INSERT INTO auth_tokens (id, user_id, kind, token_hash, expires_at) VALUES (?, ?, 'reset', ?, ?)",
      id("tok"),
      user.id,
      sha256(raw),
      new Date(Date.now() + 3600 * 1000).toISOString(),
    );
    const url = `${deps.paymentEnv.appUrl}/?reset=${raw}`;
    await deps.mailer.send(
      data.email.toLowerCase(),
      "Recupere a sua senha da Vekaro",
      `Olá, ${user.name}. Você pediu para recuperar a sua senha.\n\nAbra este link em até 1 hora e escolha uma senha nova:\n${url}\n\nSe não foi você, ignore esta mensagem.`,
    );
    return c.json({ ok: true });
  });

  app.post("/api/auth/reset", async (c) => {
    const data = z
      .object({
        token: z.string().min(10),
        password: z.string().min(8).max(200),
      })
      .parse(await body(c));
    const row = deps.db.get<{
      id: string;
      userId: string;
      expiresAt: string;
      usedAt: string | null;
    }>(
      `SELECT id, user_id AS userId, expires_at AS expiresAt, used_at AS usedAt
       FROM auth_tokens WHERE token_hash = ? AND kind = 'reset'`,
      sha256(data.token),
    );
    if (!row || row.usedAt || row.expiresAt < nowIso())
      throw new HttpError(
        400,
        "Link de recuperação vencido ou já usado; peça outro.",
      );
    deps.db.tx(() => {
      deps.db.run(
        "UPDATE users SET password_hash = ? WHERE id = ?",
        hashPassword(data.password),
        row.userId,
      );
      deps.db.run(
        "UPDATE auth_tokens SET used_at = ? WHERE id = ?",
        nowIso(),
        row.id,
      );
      deps.db.run("DELETE FROM sessions WHERE user_id = ?", row.userId);
    });
    return c.json({ ok: true });
  });

  app.get("/api/me", (c) => {
    const s = requireSession(deps, c);
    return c.json({
      user: publicUser(s.user),
      company: publicCompany(s.company),
      role: s.role,
    });
  });

  app.get("/api/bootstrap", (c) => {
    const s = requireSession(deps, c);
    const count = (sql: string) =>
      deps.db.get<{ n: number }>(sql, s.company.id)?.n ?? 0;
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);
    const ordersThisMonth =
      deps.db.get<{ n: number }>(
        "SELECT COUNT(*) AS n FROM orders WHERE company_id = ? AND created_at >= ?",
        s.company.id,
        monthStart.toISOString(),
      )?.n ?? 0;
    return c.json({
      user: publicUser(s.user),
      company: publicCompany(s.company),
      role: s.role,
      plans: PLANS,
      usage: {
        ordersThisMonth,
        bays: count("SELECT COUNT(*) AS n FROM bays WHERE company_id = ?"),
        mechanics: count(
          "SELECT COUNT(*) AS n FROM mechanics WHERE company_id = ? AND active = 1",
        ),
        lowStock: count(
          "SELECT COUNT(*) AS n FROM parts WHERE company_id = ? AND stock <= min_stock",
        ),
        openOrders: count(
          "SELECT COUNT(*) AS n FROM orders WHERE company_id = ? AND status IN ('quote','awaiting_approval','approved','in_progress','ready')",
        ),
      },
      mailConfigured: deps.mailer.configured,
    });
  });

  app.put("/api/company", async (c) => {
    const s = requireSession(deps, c);
    const data = z
      .object({
        name: z.string().min(2).max(160),
        document: z.string().max(40).default(""),
        phone: z.string().max(40).default(""),
        address: z.string().max(240).default(""),
        logo: z.string().optional(),
        photo: z.string().optional(),
      })
      .parse(await body(c));
    assertDocument(data.document, s.company.document);
    deps.db.run(
      "UPDATE companies SET name = ?, document = ?, phone = ?, address = ?, logo = ?, photo = ? WHERE id = ?",
      data.name.trim(),
      data.document,
      data.phone,
      data.address,
      checkPhoto(data.logo ?? s.company.logo),
      checkPhoto(data.photo ?? s.company.photo),
      s.company.id,
    );
    const next = requireSession(deps, c);
    return c.json({ company: publicCompany(next.company) });
  });

  app.put("/api/me/locale", async (c) => {
    const s = requireSession(deps, c);
    const data = z
      .object({ locale: z.enum(["pt-BR", "en", "es"]) })
      .parse(await body(c));
    deps.db.run(
      "UPDATE users SET locale = ? WHERE id = ?",
      data.locale,
      s.user.id,
    );
    return c.json({ ok: true });
  });

  app.get("/api/billing", (c) => {
    const s = requireSession(deps, c);
    const charges = deps.db.all(
      `SELECT ${CHARGE_COLS} FROM charges WHERE company_id = ? AND purpose = 'plan' ORDER BY created_at DESC LIMIT 30`,
      s.company.id,
    );
    return c.json({ plan: s.company.plan, plans: PLANS, charges });
  });

  app.post("/api/billing/checkout", async (c) => {
    const s = requireSession(deps, c);
    const data = z
      .object({
        plan: z.string(),
        provider: z.enum(["pix", "stripe", "mercadopago"]),
        amountCents: z.number().int(),
        installments: z.number().int().min(1).max(12),
      })
      .parse(await body(c));
    if (!isPlan(data.plan)) throw new HttpError(400, "Escolha um dos planos.");
    const charge = await createCharge(
      deps.db,
      {
        companyId: s.company.id,
        companyName: s.company.name,
        purpose: "plan",
        refId: data.plan,
        title: `Vekaro ${PLANS[data.plan].name}`,
        provider: data.provider,
        amountCents: data.amountCents,
        installments: data.installments,
        maxCents: PLANS[data.plan].priceCents,
      },
      deps.paymentEnv,
      deps.fetchFn,
    );
    return c.json({ charge }, 201);
  });

  app.post("/api/webhooks/stripe", async (c) => {
    const secret = env.STRIPE_WEBHOOK_SECRET ?? "";
    if (!secret) throw new HttpError(503, "Webhook da Stripe não configurado.");
    const payload = await c.req.text();
    if (
      !verifyStripeSignature(
        payload,
        c.req.header("stripe-signature") ?? "",
        secret,
      )
    )
      throw new HttpError(401, "Assinatura inválida.");
    const event = JSON.parse(payload) as {
      id?: string;
      type?: string;
      data?: { object?: { metadata?: { charge_id?: string } } };
    };
    if (event.id && recordWebhook(deps.db, "stripe", event.id)) {
      if (
        event.type === "checkout.session.completed" &&
        event.data?.object?.metadata?.charge_id
      )
        markChargePaid(deps.db, event.data.object.metadata.charge_id);
    }
    return c.json({ received: true });
  });

  app.post("/api/webhooks/mercadopago", async (c) => {
    const secret = env.MERCADOPAGO_WEBHOOK_SECRET ?? "";
    if (!secret)
      throw new HttpError(503, "Webhook do Mercado Pago não configurado.");
    const payload = (await c.req.json().catch(() => ({}))) as {
      id?: string | number;
      type?: string;
      data?: { id?: string | number };
    };
    const dataId = String(payload.data?.id ?? c.req.query("data.id") ?? "");
    const ok = verifyMpSignature(
      c.req.header("x-signature") ?? "",
      secret,
      dataId,
      c.req.header("x-request-id") ?? "",
    );
    if (!ok) throw new HttpError(401, "Assinatura inválida.");
    const eventId = String(payload.id ?? dataId);
    if (
      recordWebhook(deps.db, "mercadopago", eventId) &&
      payload.type === "payment" &&
      dataId
    ) {
      const tokenMp = deps.paymentEnv.mercadoPagoToken;
      if (!tokenMp) throw new HttpError(503, "Mercado Pago não configurado.");
      const res = await deps.fetchFn(
        `https://api.mercadopago.com/v1/payments/${dataId}`,
        {
          headers: { Authorization: `Bearer ${tokenMp}` },
        },
      );
      if (res.ok) {
        const payment = (await res.json()) as {
          status?: string;
          external_reference?: string;
        };
        if (payment.status === "approved" && payment.external_reference)
          markChargePaid(deps.db, payment.external_reference);
      }
    }
    return c.json({ received: true });
  });

  registerShopRoutes(app, deps);
  registerTeamRoutes(app, deps);
  registerAgendaRoutes(app, deps);
  registerOrderRoutes(app, deps);
  registerReportRoutes(app, deps);
  registerOrderPaymentRoutes(app, deps);

  if (deps.staticDir) {
    app.use("/assets/*", serveStatic({ root: deps.staticDir }));
    app.use("/favicon.svg", serveStatic({ root: deps.staticDir }));
    app.get("*", (c) => {
      const index = join(deps.staticDir as string, "index.html");
      if (!existsSync(index)) return c.text("Vekaro", 200);
      return c.html(readFileSync(index, "utf8"));
    });
  }
  return app;
}
