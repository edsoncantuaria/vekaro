import { useState } from "react";
import { plateFmt, type Locale } from "./api";
import { t } from "./i18n";
import { Thumb } from "./components";
import { useDebounced, useList, type Vehicle } from "./shop-shared";
import { LoadError } from "./parts-ui";
import { HistoryModal } from "./vehicle-history";
import { VehicleModal } from "./vehicle-modal";

export function VehiclesPanel({
  locale,
  initialQuery = "",
}: {
  locale: Locale;
  initialQuery?: string;
}) {
  const [q, setQ] = useState(initialQuery);
  const settled = useDebounced(q);
  const { rows, error, loading, load } = useList<Vehicle>(
    `/api/vehicles?q=${encodeURIComponent(settled)}`,
    "vehicles",
  );
  const [editing, setEditing] = useState<Vehicle | "new" | null>(null);
  const [history, setHistory] = useState<Vehicle | null>(null);
  return (
    <>
      <div className="main-head">
        <h1>{t(locale, "vehicles")}</h1>
        <span className="spacer" />
        <button
          type="button"
          className="btn primary"
          onClick={() => setEditing("new")}
        >
          {t(locale, "newVehicle")}
        </button>
      </div>
      {error && <LoadError message={error} onRetry={() => void load()} />}
      <div className="toolbar">
        <input
          className="search"
          value={q}
          placeholder={t(locale, "searchVehicles")}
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
              {t(locale, "newVehicle")}
            </button>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t(locale, "plate")}</th>
                <th>{t(locale, "vehicle")}</th>
                <th>{t(locale, "owner")}</th>
                <th className="num col-hide-mobile">{t(locale, "km")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => (
                <tr key={v.id}>
                  <td>
                    <span className="with-thumb">
                      <Thumb src={v.photo} alt={plateFmt(v.plate)} />
                      <span className="strong">{plateFmt(v.plate)}</span>
                    </span>
                  </td>
                  <td>
                    {v.brand} {v.model}
                    {v.year ? ` · ${v.year}` : ""}
                    {v.color ? ` · ${v.color}` : ""}
                  </td>
                  <td>{v.customerName}</td>
                  <td className="num col-hide-mobile">
                    {v.km.toLocaleString(locale)}
                  </td>
                  <td className="num">
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => setHistory(v)}
                    >
                      {t(locale, "history")}
                    </button>{" "}
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => setEditing(v)}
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
        <VehicleModal
          locale={locale}
          vehicle={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            void load();
          }}
        />
      )}
      {history && (
        <HistoryModal
          locale={locale}
          vehicle={history}
          onClose={() => setHistory(null)}
        />
      )}
    </>
  );
}
