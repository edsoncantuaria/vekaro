import { useEffect, useState } from "react";
import {
  api,
  centsFromInput,
  dateFmt,
  inputFromCents,
  money,
  post,
  put,
  type Charge,
  type Company,
  type Locale,
} from "./api";
import { t } from "./i18n";
import { Field, Modal, PhotoField, Select, type ToastFn } from "./components";

export interface PlanInfo {
  name: string;
  priceCents: number;
  ordersPerMonth: number;
  bays: number;
  mechanics: number;
}
export type Plans = Record<string, PlanInfo>;

export function PlansGrid({
  locale,
  plans,
  current,
  onPick,
}: {
  locale: Locale;
  plans: Plans;
  current?: string;
  onPick?: (key: string) => void;
}) {
  const entries = Object.entries(plans);
  const currentIdx = entries.findIndex(([key]) => key === current);
  const primaryKey =
    currentIdx >= 0
      ? entries[currentIdx + 1]?.[0]
      : (entries[1]?.[0] ?? entries[0]?.[0]);
  return (
    <div className="plans-grid">
      {entries.map(([key, plan]) => (
        <div
          key={key}
          className={key === current ? "plan-card current" : "plan-card"}
        >
          <h3>{plan.name}</h3>
          <div className="plan-price">
            {money(plan.priceCents, locale)}
            <span className="muted" style={{ fontSize: 13 }}>
              {t(locale, "perMonth")}
            </span>
          </div>
          <ul>
            <li>
              {plan.ordersPerMonth >= 100000
                ? `${t(locale, "ordersMonth")}: ${t(locale, "unlimited")}`
                : `${plan.ordersPerMonth} ${t(locale, "ordersMonth")}`}
            </li>
            <li>
              {plan.bays} {t(locale, "baysWord")}
            </li>
            <li>
              {plan.mechanics} {t(locale, "mechanicsWord")}
            </li>
          </ul>
          {onPick && (
            <button
              type="button"
              className={key === primaryKey ? "btn primary" : "btn"}
              onClick={() => onPick(key)}
            >
              {t(locale, "subscribe")}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

export function PlanPanel({
  locale,
  company,
  plans,
  usage,
  onChanged,
}: {
  locale: Locale;
  company: Company;
  plans: Plans;
  usage: { ordersThisMonth: number; bays: number; mechanics: number };
  onChanged: () => void;
}) {
  const [charges, setCharges] = useState<Charge[]>([]);
  const [pick, setPick] = useState<string>("");
  const [error, setError] = useState("");
  useEffect(() => {
    void api<{ charges: Charge[] }>("/api/billing")
      .then((d) => setCharges(d.charges))
      .catch((e: Error) => setError(e.message));
  }, []);
  const current = plans[company.plan];
  return (
    <>
      <div className="main-head">
        <h1>{t(locale, "plan")}</h1>
      </div>
      {error && <div className="error-box">{error}</div>}
      <div className="notice-box">
        {t(locale, "currentPlan")}:{" "}
        <strong>{current?.name ?? company.plan}</strong> · {t(locale, "usage")}:{" "}
        {usage.ordersThisMonth}/{current?.ordersPerMonth}{" "}
        {t(locale, "ordersMonth")} · {usage.bays}/{current?.bays}{" "}
        {t(locale, "baysWord")} · {usage.mechanics}/{current?.mechanics}{" "}
        {t(locale, "mechanicsWord")}
      </div>
      <PlansGrid
        locale={locale}
        plans={plans}
        current={company.plan}
        onPick={setPick}
      />
      {charges.length > 0 && (
        <div className="panel" style={{ marginTop: 16, padding: 16 }}>
          <h3>{t(locale, "billingHistory")}</h3>
          {charges.map((charge) => (
            <div className="item-row" key={charge.id}>
              <span style={{ flex: 1 }}>
                {plans[charge.refId]?.name ?? charge.refId} · {charge.provider}{" "}
                · {charge.installments}x
              </span>
              <span className="muted">{dateFmt(charge.createdAt, locale)}</span>
              <strong>{money(charge.amountCents, locale)}</strong>
              <span className="chip">
                <span
                  className="dot"
                  style={{
                    background:
                      charge.status === "paid" ? "var(--ok)" : "var(--warn)",
                  }}
                />
                {charge.status === "paid"
                  ? t(locale, "paidStatus")
                  : t(locale, "pending")}
              </span>
              {charge.checkoutUrl && charge.status !== "paid" && (
                <a
                  className="btn small"
                  href={charge.checkoutUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t(locale, "openCheckout")}
                </a>
              )}
              {charge.pixCode && charge.status !== "paid" && (
                <span
                  className="cell-sub"
                  style={{ wordBreak: "break-all", maxWidth: 320 }}
                >
                  {charge.pixCode}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      {pick && (
        <SubscribeModal
          locale={locale}
          planKey={pick}
          plan={plans[pick]}
          onClose={() => setPick("")}
          onDone={() => {
            setPick("");
            onChanged();
            void api<{ charges: Charge[] }>("/api/billing").then((d) =>
              setCharges(d.charges),
            );
          }}
        />
      )}
    </>
  );
}

function SubscribeModal({
  locale,
  planKey,
  plan,
  onClose,
  onDone,
}: {
  locale: Locale;
  planKey: string;
  plan: PlanInfo;
  onClose: () => void;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState(inputFromCents(plan.priceCents));
  const [provider, setProvider] = useState("mercadopago");
  const [installments, setInstallments] = useState("1");
  const [error, setError] = useState("");
  async function submit() {
    try {
      await post("/api/billing/checkout", {
        plan: planKey,
        provider,
        amountCents: centsFromInput(amount),
        installments: Number(installments),
      });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <Modal title={`${t(locale, "subscribe")} — ${plan.name}`} onClose={onClose}>
      {error && <div className="error-box">{error}</div>}
      <div className="form-grid">
        <Field label={t(locale, "payPart")}>
          <input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <Field label={t(locale, "installments")}>
          <Select
            ariaLabel={t(locale, "installments")}
            value={installments}
            onChange={setInstallments}
            options={Array.from({ length: 12 }, (_, i) => ({
              value: String(i + 1),
              label: `${i + 1}x`,
            }))}
          />
        </Field>
        <div className="full">
          <Field label={t(locale, "provider")}>
            <Select
              ariaLabel={t(locale, "provider")}
              value={provider}
              onChange={setProvider}
              options={[
                { value: "mercadopago", label: "Mercado Pago" },
                { value: "stripe", label: "Stripe" },
                { value: "pix", label: "Pix" },
              ]}
            />
          </Field>
        </div>
      </div>
      <div className="modal-foot">
        <button type="button" className="btn" onClick={onClose}>
          {t(locale, "cancel")}
        </button>
        <button
          type="button"
          className="btn primary"
          onClick={() => void submit()}
        >
          {t(locale, "createCharge")}
        </button>
      </div>
    </Modal>
  );
}

export function ShopPanel({
  locale,
  toast,
  company,
  onChanged,
}: {
  locale: Locale;
  toast: ToastFn;
  company: Company;
  onChanged: () => void;
}) {
  const [form, setForm] = useState({
    name: company.name,
    document: company.document,
    phone: company.phone,
    address: company.address,
    logo: company.logo,
    photo: company.photo,
  });
  const [error, setError] = useState("");
  const set = (k: string, v: string) => setForm({ ...form, [k]: v });
  async function submit() {
    try {
      await put("/api/company", form);
      toast(t(locale, "shopSaved"));
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <>
      <div className="main-head">
        <h1>{t(locale, "shop")}</h1>
      </div>
      {error && <div className="error-box">{error}</div>}
      <div className="panel" style={{ padding: 18, maxWidth: 720 }}>
        {form.photo && (
          <img
            src={form.photo}
            alt={t(locale, "facade")}
            style={{
              width: "100%",
              maxHeight: 200,
              objectFit: "cover",
              borderRadius: 6,
              border: "1px solid var(--border)",
              marginBottom: 16,
            }}
          />
        )}
        <div className="form-grid">
          <div className="full">
            <Field label={t(locale, "shopName")}>
              <input
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
              />
            </Field>
          </div>
          <Field label={t(locale, "document")}>
            <input
              value={form.document}
              onChange={(e) => set("document", e.target.value)}
            />
          </Field>
          <Field label={t(locale, "phone")}>
            <input
              value={form.phone}
              onChange={(e) => set("phone", e.target.value)}
            />
          </Field>
          <div className="full">
            <Field label={t(locale, "address")}>
              <input
                value={form.address}
                onChange={(e) => set("address", e.target.value)}
              />
            </Field>
          </div>
          <PhotoField
            label={t(locale, "logo")}
            value={form.logo}
            onChange={(v) => set("logo", v)}
            locale={locale}
          />
          <PhotoField
            label={t(locale, "facade")}
            value={form.photo}
            onChange={(v) => set("photo", v)}
            locale={locale}
          />
        </div>
        <button
          type="button"
          className="btn primary"
          style={{ marginTop: 16 }}
          onClick={() => void submit()}
        >
          {t(locale, "saveShop")}
        </button>
      </div>
    </>
  );
}
