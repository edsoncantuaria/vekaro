import { useState } from "react";
import type { Locale } from "./api";
import { t } from "./i18n";
import { Thumb } from "./components";
import { useDebounced, useList, type Customer } from "./shop-shared";
import { maskDocument, maskPhone } from "./masks";
import { LoadError, PhoneLink } from "./parts-ui";
import { CustomerModal } from "./customer-modal";

export function CustomersPanel({
  locale,
  onShowVehicles,
}: {
  locale: Locale;
  onShowVehicles: (customerName: string) => void;
}) {
  const [q, setQ] = useState("");
  const settled = useDebounced(q);
  const { rows, error, loading, load } = useList<Customer>(
    `/api/customers?q=${encodeURIComponent(settled)}`,
    "customers",
  );
  const [editing, setEditing] = useState<Customer | "new" | null>(null);
  return (
    <>
      <div className="main-head">
        <h1>{t(locale, "customers")}</h1>
        <span className="spacer" />
        <button
          type="button"
          className="btn primary"
          onClick={() => setEditing("new")}
        >
          {t(locale, "newCustomer")}
        </button>
      </div>
      {error && <LoadError message={error} onRetry={() => void load()} />}
      <div className="toolbar">
        <input
          className="search"
          value={q}
          placeholder={t(locale, "searchCustomers")}
          aria-label={t(locale, "search")}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <div className="panel table-wrap">
        {loading ? (
          <div className="empty-state">{t(locale, "loading")}</div>
        ) : rows.length === 0 && error ? (
          <div className="empty-state">{t(locale, "loadFailed")}</div>
        ) : rows.length === 0 && q ? (
          <div className="empty-state">
            <p>{t(locale, "noResults")}</p>
            <button type="button" className="btn" onClick={() => setQ("")}>
              {t(locale, "clearFilters")}
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="empty-state">
            <p>{t(locale, "empty")}</p>
            <button
              type="button"
              className="btn primary"
              onClick={() => setEditing("new")}
            >
              {t(locale, "newCustomer")}
            </button>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t(locale, "customer")}</th>
                <th className="col-hide-mobile">{t(locale, "document")}</th>
                <th>{t(locale, "phone")}</th>
                <th className="col-hide-mobile">{t(locale, "email")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td>
                    <span className="with-thumb">
                      <Thumb src={c.photo} alt={c.name} />
                      <span className="strong">{c.name}</span>
                    </span>
                  </td>
                  <td className="col-hide-mobile">
                    {c.document ? maskDocument(c.document) : "—"}
                  </td>
                  <td>
                    <PhoneLink phone={maskPhone(c.phone)} />
                  </td>
                  <td className="col-hide-mobile">{c.email || "—"}</td>
                  <td className="num">
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => onShowVehicles(c.name)}
                    >
                      {t(locale, "cars")}
                    </button>{" "}
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => setEditing(c)}
                    >
                      {t(locale, "edit")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {editing && (
        <CustomerModal
          locale={locale}
          customer={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            void load();
          }}
        />
      )}
    </>
  );
}
