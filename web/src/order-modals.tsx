import { useEffect, useState } from "react";
import {
  api,
  centsFromInput,
  inputFromCents,
  money,
  plateFmt,
  post,
  type Locale,
  type Order,
} from "./api";
import { t } from "./i18n";
import { Field, Modal, Select, type ToastFn } from "./components";
import type { PartRef } from "./panels-orders";

export function AddItemModal({
  kind,
  order,
  locale,
  onClose,
  onDone,
}: {
  kind: "labor" | "part";
  order: Order;
  locale: Locale;
  onClose: () => void;
  onDone: () => void;
}) {
  const [parts, setParts] = useState<PartRef[]>([]);
  const [partId, setPartId] = useState("");
  const [description, setDescription] = useState("");
  const [qty, setQty] = useState("1");
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (kind !== "part") return;
    void api<{ parts: PartRef[] }>("/api/parts")
      .then((d) => {
        setParts(d.parts);
        const first = d.parts[0];
        if (first) {
          setPartId(first.id);
          setDescription(first.name);
          setPrice(inputFromCents(first.priceCents));
        }
      })
      .catch((e: Error) => setError(e.message));
  }, [kind]);
  async function submit() {
    try {
      await post(`/api/orders/${order.id}/items`, {
        kind,
        partId: kind === "part" ? partId : null,
        description,
        qty: Number(qty.replace(",", ".")) || 0,
        unitPriceCents: centsFromInput(price),
      });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <Modal
      title={kind === "labor" ? t(locale, "addLabor") : t(locale, "addPart")}
      onClose={onClose}
    >
      {error && <div className="error-box">{error}</div>}
      <div className="form-grid">
        {kind === "part" && (
          <div className="full">
            <Field label={t(locale, "part")}>
              <Select
                ariaLabel={t(locale, "part")}
                value={partId}
                onChange={(v) => {
                  setPartId(v);
                  const part = parts.find((p) => p.id === v);
                  if (part) {
                    setDescription(part.name);
                    setPrice(inputFromCents(part.priceCents));
                  }
                }}
                options={parts.map((p) => ({
                  value: p.id,
                  label: `${p.name}${p.sku ? ` · ${p.sku}` : ""} · ${t(locale, "stock")} ${p.stock}`,
                }))}
              />
            </Field>
          </div>
        )}
        <div className="full">
          <Field label={t(locale, "description")}>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
        </div>
        <Field label={t(locale, "qty")}>
          <input
            inputMode="decimal"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        </Field>
        <Field label={t(locale, "unitPrice")}>
          <input
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </Field>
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
          {t(locale, "addItem")}
        </button>
      </div>
    </Modal>
  );
}

export function QuoteModal({
  order,
  locale,
  toast,
  onClose,
  onDone,
}: {
  order: Order;
  locale: Locale;
  toast: ToastFn;
  onClose: () => void;
  onDone: () => void;
}) {
  const [url, setUrl] = useState("");
  const [sendEmail, setSendEmail] = useState(false);
  const [error, setError] = useState("");
  async function generate() {
    try {
      const data = await post<{ url: string; emailSent: boolean }>(
        `/api/orders/${order.id}/quote-link`,
        { sendEmail },
      );
      setUrl(data.url);
      toast(t(locale, "quoteSent"), {
        label: t(locale, "viewQuote"),
        onSelect: () => window.open(data.url, "_blank", "noreferrer"),
      });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <Modal title={t(locale, "sendQuote")} onClose={onClose}>
      {error && <div className="error-box">{error}</div>}
      {!url ? (
        <>
          <p className="muted">
            {order.customerName} · {plateFmt(order.plate)} ·{" "}
            {money(order.totalCents, locale)}
          </p>
          <label className="field" style={{ marginTop: 12 }}>
            <span>
              <input
                type="checkbox"
                style={{ width: "auto", minHeight: 0, marginRight: 8 }}
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
              />
              {t(locale, "sendByEmail")}
              {order.customerEmail ? ` (${order.customerEmail})` : ""}
            </span>
          </label>
          <div className="modal-foot">
            <button type="button" className="btn" onClick={onClose}>
              {t(locale, "cancel")}
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={() => void generate()}
            >
              {t(locale, "sendQuote")}
            </button>
          </div>
        </>
      ) : (
        <>
          <Field label={t(locale, "copyLink")}>
            <input readOnly value={url} aria-label={t(locale, "copyLink")} />
          </Field>
          <div className="modal-foot">
            <button
              type="button"
              className="btn"
              onClick={() => {
                void navigator.clipboard.writeText(url);
                toast(t(locale, "linkCopied"));
              }}
            >
              {t(locale, "copyLink")}
            </button>
            <button type="button" className="btn primary" onClick={onClose}>
              {t(locale, "close")}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

export function PaymentModal({
  order,
  locale,
  onClose,
  onDone,
}: {
  order: Order;
  locale: Locale;
  onClose: () => void;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState(inputFromCents(order.balanceCents));
  const [method, setMethod] = useState("pix");
  const [installments, setInstallments] = useState("1");
  const [error, setError] = useState("");
  async function submit() {
    try {
      await post(`/api/orders/${order.id}/payments`, {
        amountCents: centsFromInput(amount),
        method,
        installments: Number(installments),
      });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <Modal title={t(locale, "registerPayment")} onClose={onClose}>
      {error && <div className="error-box">{error}</div>}
      <div className="form-grid">
        <Field label={t(locale, "amount")}>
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
          <Field label={t(locale, "method")}>
            <Select
              ariaLabel={t(locale, "method")}
              value={method}
              onChange={setMethod}
              options={["dinheiro", "cartao", "pix", "transferencia"].map(
                (m) => ({
                  value: m,
                  label: t(locale, m as never),
                }),
              )}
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
          {t(locale, "save")}
        </button>
      </div>
    </Modal>
  );
}

export function ChargeModal({
  order,
  locale,
  onClose,
  onDone,
}: {
  order: Order;
  locale: Locale;
  onClose: () => void;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState(inputFromCents(order.balanceCents));
  const [provider, setProvider] = useState("mercadopago");
  const [installments, setInstallments] = useState("1");
  const [error, setError] = useState("");
  async function submit() {
    try {
      await post(`/api/orders/${order.id}/charge`, {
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
    <Modal title={t(locale, "charge")} onClose={onClose}>
      {error && <div className="error-box">{error}</div>}
      <div className="form-grid">
        <Field label={t(locale, "amount")}>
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
