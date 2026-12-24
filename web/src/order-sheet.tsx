import { useEffect, useState } from "react";
import {
  api,
  dateFmt,
  errorText,
  money,
  plateFmt,
  type Company,
  type Locale,
  type Order,
} from "./api";
import { t } from "./i18n";
import { Modal } from "./components";

/** Folha impressa da ordem ou do orçamento, para o balcão e para o carro. */
export function OrderSheetModal({
  order,
  locale,
  onClose,
}: {
  order: Order;
  locale: Locale;
  onClose: () => void;
}) {
  const [company, setCompany] = useState<Company | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    void api<{ company: Company }>("/api/me")
      .then((d) => setCompany(d.company))
      .catch((e: unknown) => setError(errorText(e)));
  }, []);
  return (
    <Modal title={t(locale, "printOrder")} onClose={onClose} wide>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      {!company && !error && <p className="muted">{t(locale, "loading")}</p>}
      {company && (
        <div className="receipt-sheet">
          <h2>{company.name}</h2>
          <div className="muted">
            {[company.document, company.phone, company.address]
              .filter(Boolean)
              .join(" · ")}
          </div>
          <h3 className="sheet-title">
            {t(locale, "order")} #{order.number} · {plateFmt(order.plate)}
          </h3>
          <p>
            {order.brand} {order.model} · {order.customerName}
            {order.customerPhone ? ` · ${order.customerPhone}` : ""}
            {order.km ? ` · ${order.km.toLocaleString(locale)} km` : ""}
            <br />
            {t(locale, "date")}: {dateFmt(order.createdAt, locale)}
            {order.promisedAt
              ? ` · ${t(locale, "promised")}: ${dateFmt(order.promisedAt, locale)}`
              : ""}
            {order.mechanicName
              ? ` · ${t(locale, "mechanic")}: ${order.mechanicName}`
              : ""}
          </p>
          {order.complaint && (
            <p>
              <strong>{t(locale, "complaint")}:</strong> {order.complaint}
            </p>
          )}
          {order.diagnosis && (
            <p>
              <strong>{t(locale, "diagnosis")}:</strong> {order.diagnosis}
            </p>
          )}
          <table>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.id}>
                  <td>{item.description}</td>
                  <td className="num">
                    {item.qty.toLocaleString(locale)} ×{" "}
                    {money(item.unitPriceCents, locale)}
                  </td>
                  <td className="num">
                    {money(Math.round(item.qty * item.unitPriceCents), locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="totals">
            {order.discountCents > 0 && (
              <div className="row">
                <span>{t(locale, "discount")}</span>
                <span>−{money(order.discountCents, locale)}</span>
              </div>
            )}
            <div className="row grand">
              <span>{t(locale, "total")}</span>
              <span>{money(order.totalCents, locale)}</span>
            </div>
          </div>
          <p className="muted sheet-sign">
            _________________________________
            <br />
            {t(locale, "customerSignature")}
          </p>
        </div>
      )}
      <div className="modal-foot no-print">
        <button
          type="button"
          className="btn"
          disabled={!company}
          onClick={() => window.print()}
        >
          {t(locale, "printOrder")}
        </button>
        <button type="button" className="btn primary" onClick={onClose}>
          {t(locale, "close")}
        </button>
      </div>
    </Modal>
  );
}
