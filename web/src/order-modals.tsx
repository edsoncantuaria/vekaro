import { useState } from "react";
import {
  api,
  centsFromInput,
  errorText,
  inputFromCents,
  money,
  plateFmt,
  post,
  type Locale,
  type Order,
} from "./api";
import { t } from "./i18n";
import { Checkbox, Field, Modal, Select, SubmitButton } from "./components";
import { MaskedInput } from "./masked-input";
import { maskMoney } from "./masks";
import { useToast } from "./feedback";
import { SelectHint } from "./parts-ui";
import type { Customer } from "./shop-shared";
import { CustomerModal } from "./customer-modal";

export function QuoteModal({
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
  const toast = useToast();
  const [url, setUrl] = useState("");
  const [sendEmail, setSendEmail] = useState(false);
  const [error, setError] = useState("");
  const [owner, setOwner] = useState<Customer | null>(null);
  /** Edição usa o cadastro completo, com foto, para não apagar nada. */
  async function editOwner() {
    try {
      const data = await api<{ customers: Customer[] }>(
        `/api/customers?q=${encodeURIComponent(order.customerName)}`,
      );
      setOwner(data.customers.find((c) => c.id === order.customerId) ?? null);
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function generate() {
    try {
      const data = await post<{ url: string; emailSent: boolean }>(
        `/api/orders/${order.id}/quote-link`,
        { sendEmail },
      );
      setUrl(data.url);
      toast.success(t(locale, "quoteSent"), {
        label: t(locale, "viewQuote"),
        onSelect: () => window.open(data.url, "_blank", "noreferrer"),
      });
      onDone();
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <>
      <Modal title={t(locale, "sendQuote")} onClose={onClose}>
        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}
        {!url ? (
          <>
            <p className="muted">
              {order.customerName} · {plateFmt(order.plate)} ·{" "}
              {money(order.totalCents, locale)}
            </p>
            <div style={{ marginTop: 12 }}>
              <Checkbox
                checked={sendEmail}
                onChange={setSendEmail}
                disabled={!order.customerEmail}
              >
                {t(locale, "sendByEmail")}
                {order.customerEmail ? ` (${order.customerEmail})` : ""}
              </Checkbox>
              {!order.customerEmail && (
                <SelectHint
                  text={t(locale, "noCustomerEmail")}
                  action={t(locale, "addEmail")}
                  onAction={() => void editOwner()}
                />
              )}
            </div>
            <div className="modal-foot">
              <button type="button" className="btn" onClick={onClose}>
                {t(locale, "cancel")}
              </button>
              <SubmitButton onSubmit={generate}>
                {t(locale, "sendQuote")}
              </SubmitButton>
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
                onClick={() =>
                  void navigator.clipboard
                    .writeText(url)
                    .then(() => toast.success(t(locale, "linkCopied")))
                    .catch(() => toast.error(t(locale, "copyFailed")))
                }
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
      {owner && (
        <CustomerModal
          locale={locale}
          customer={owner}
          onClose={() => setOwner(null)}
          onDone={() => {
            setOwner(null);
            onDone();
          }}
        />
      )}
    </>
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
      setError(errorText(e));
    }
  }
  return (
    <Modal title={t(locale, "registerPayment")} onClose={onClose}>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      <div className="form-grid">
        <Field label={t(locale, "amount")}>
          <MaskedInput
            inputMode="numeric"
            value={amount}
            mask={maskMoney}
            onChange={setAmount}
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
        <SubmitButton onSubmit={submit}>{t(locale, "save")}</SubmitButton>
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
      setError(errorText(e));
    }
  }
  return (
    <Modal title={t(locale, "charge")} onClose={onClose}>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      <div className="form-grid">
        <Field label={t(locale, "amount")}>
          <MaskedInput
            inputMode="numeric"
            value={amount}
            mask={maskMoney}
            onChange={setAmount}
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
        <SubmitButton onSubmit={submit}>
          {t(locale, "createCharge")}
        </SubmitButton>
      </div>
    </Modal>
  );
}
