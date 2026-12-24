import { useCallback, useEffect, useState } from "react";
import { api, dateFmt, errorText, money, plateFmt, type Locale } from "./api";
import { t } from "./i18n";
import { Modal, StatusChip, Thumb } from "./components";
import { LoadError, PhoneLink } from "./parts-ui";
import { maskPhone } from "./masks";
import type { Vehicle } from "./shop-shared";

interface HistoryOrder {
  id: string;
  number: number;
  status: string;
  complaint: string;
  km: number;
  discountCents: number;
  createdAt: string;
  subtotalCents: number;
  paidCents: number;
}
export function HistoryModal({
  locale,
  vehicle: listed,
  onClose,
}: {
  locale: Locale;
  vehicle: Vehicle;
  onClose: () => void;
}) {
  const [orders, setOrders] = useState<HistoryOrder[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    setError("");
    void api<{ orders: HistoryOrder[] }>(`/api/vehicles/${listed.id}/history`)
      .then((d) => setOrders(d.orders))
      .catch((e: unknown) => setError(errorText(e)));
  }, [listed.id]);
  useEffect(load, [load]);
  return (
    <Modal title={t(locale, "history")} onClose={onClose} wide>
      <div className="with-thumb" style={{ marginBottom: 12 }}>
        <Thumb src={listed.photo} alt={plateFmt(listed.plate)} />
        <div>
          <strong>
            {plateFmt(listed.plate)} · {listed.brand} {listed.model}
          </strong>
          <div className="muted">
            {listed.customerName} ·{" "}
            <PhoneLink phone={maskPhone(listed.customerPhone)} /> ·{" "}
            {listed.km.toLocaleString(locale)} km
          </div>
        </div>
      </div>
      {error && <LoadError message={error} onRetry={load} />}
      {!orders && !error && <p className="muted">{t(locale, "loading")}</p>}
      {orders?.length === 0 && (
        <div className="empty-state">{t(locale, "empty")}</div>
      )}
      {orders && orders.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t(locale, "order")}</th>
                <th>{t(locale, "date")}</th>
                <th>{t(locale, "status")}</th>
                <th>{t(locale, "complaint")}</th>
                <th className="num">{t(locale, "km")}</th>
                <th className="num">{t(locale, "total")}</th>
                <th className="num">{t(locale, "paid")}</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="strong">#{o.number}</td>
                  <td>{dateFmt(o.createdAt, locale)}</td>
                  <td>
                    <StatusChip status={o.status} locale={locale} />
                  </td>
                  <td>{o.complaint || "—"}</td>
                  <td className="num">
                    {o.km ? o.km.toLocaleString(locale) : "—"}
                  </td>
                  <td className="num">
                    {money(
                      Math.max(0, o.subtotalCents - o.discountCents),
                      locale,
                    )}
                  </td>
                  <td className="num">{money(o.paidCents, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="modal-foot">
        <button type="button" className="btn primary" onClick={onClose}>
          {t(locale, "close")}
        </button>
      </div>
    </Modal>
  );
}
