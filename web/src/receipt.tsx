import { useEffect, useState } from "react";
import {
  api,
  dateFmt,
  errorText,
  money,
  plateFmt,
  type Locale,
  type Order,
} from "./api";
import { t } from "./i18n";
import { Modal, Thumb } from "./components";

interface Receipt {
  number: string;
  issuedAt: string;
  company: {
    name: string;
    document: string;
    phone: string;
    address: string;
    logo: string;
  };
  customerName: string;
  plate: string;
  vehicle: string;
  orderNumber: number;
  items: {
    kind: string;
    description: string;
    qty: number;
    unitPriceCents: number;
  }[];
  totalCents: number;
  amountCents: number;
  paidCents: number;
  balanceCents: number;
  provider: string;
  method: string;
  installments: number;
}
export function ReceiptModal({
  order,
  chargeId,
  locale,
  onClose,
}: {
  order: Order;
  chargeId: string;
  locale: Locale;
  onClose: () => void;
}) {
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    void api<{ receipt: Receipt }>(
      `/api/orders/${order.id}/receipt/${chargeId}`,
    )
      .then((d) => setReceipt(d.receipt))
      .catch((e: unknown) => setError(errorText(e)));
  }, [order.id, chargeId]);
  return (
    <Modal title={t(locale, "receiptOf")} onClose={onClose} wide>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      {!receipt && !error && <p className="muted">{t(locale, "loading")}</p>}
      {receipt && (
        <div className="receipt-sheet">
          <div className="with-thumb">
            {receipt.company.logo && (
              <Thumb src={receipt.company.logo} alt={receipt.company.name} />
            )}
            <div>
              <h2>{receipt.company.name}</h2>
              <div className="muted">
                {[
                  receipt.company.document,
                  receipt.company.phone,
                  receipt.company.address,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </div>
            <span style={{ flex: 1 }} />
            <div className="muted">
              #{receipt.number}
              <br />
              {dateFmt(receipt.issuedAt, locale)}
            </div>
          </div>
          <p>
            {t(locale, "receivedFrom")} <strong>{receipt.customerName}</strong>{" "}
            {t(locale, "referringOrder")} #{receipt.orderNumber} ·{" "}
            {receipt.vehicle} · {plateFmt(receipt.plate)}
          </p>
          <table>
            <tbody>
              {receipt.items.map((item, i) => (
                <tr key={i}>
                  <td>{item.description}</td>
                  <td className="num">
                    {item.qty} × {money(item.unitPriceCents, locale)}
                  </td>
                  <td className="num">
                    {money(Math.round(item.qty * item.unitPriceCents), locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="totals">
            <div className="row">
              <span>{t(locale, "total")}</span>
              <span>{money(receipt.totalCents, locale)}</span>
            </div>
            <div className="row grand">
              <span>
                {t(locale, "paid")} (
                {receipt.provider === "manual"
                  ? t(locale, "atShop")
                  : receipt.provider}
                {receipt.method
                  ? ` · ${t(locale, receipt.method as never)}`
                  : ""}{" "}
                · {receipt.installments}x)
              </span>
              <span>{money(receipt.amountCents, locale)}</span>
            </div>
            <div className="row">
              <span>{t(locale, "balance")}</span>
              <span>{money(receipt.balanceCents, locale)}</span>
            </div>
          </div>
          <p className="muted" style={{ marginTop: 28 }}>
            _________________________________
            <br />
            {t(locale, "signature")}
          </p>
        </div>
      )}
      <div className="modal-foot no-print">
        <button
          type="button"
          className="btn"
          disabled={!receipt}
          onClick={() => window.print()}
        >
          {t(locale, "printReceipt")}
        </button>
        <button type="button" className="btn primary" onClick={onClose}>
          {t(locale, "close")}
        </button>
      </div>
    </Modal>
  );
}
