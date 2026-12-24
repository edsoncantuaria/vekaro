import { useState } from "react";
import { money, type Locale } from "./api";
import { t } from "./i18n";
import { Checkbox, Thumb } from "./components";
import { useDebounced, useList, type Part } from "./shop-shared";
import { LoadError } from "./parts-ui";
import { csvMoney, downloadCsv } from "./csv";
import { PartModal } from "./part-modal";

export function PartsPanel({
  locale,
  initialLowOnly = false,
}: {
  locale: Locale;
  initialLowOnly?: boolean;
}) {
  const [q, setQ] = useState("");
  const [lowOnly, setLowOnly] = useState(initialLowOnly);
  const settled = useDebounced(q);
  const {
    rows: all,
    error,
    loading,
    load,
  } = useList<Part>(`/api/parts?q=${encodeURIComponent(settled)}`, "parts");
  const rows = lowOnly ? all.filter((p) => p.stock <= p.minStock) : all;
  const filtered = Boolean(q) || lowOnly;
  const [editing, setEditing] = useState<Part | "new" | null>(null);
  function exportCsv() {
    downloadCsv(t(locale, "parts"), [
      [
        t(locale, "part"),
        t(locale, "sku"),
        t(locale, "brand"),
        t(locale, "stock"),
        t(locale, "minStock"),
        t(locale, "cost"),
        t(locale, "price"),
      ],
      ...rows.map((p) => [
        p.name,
        p.sku,
        p.brand,
        p.stock,
        p.minStock,
        csvMoney(p.costCents),
        csvMoney(p.priceCents),
      ]),
    ]);
  }
  return (
    <>
      <div className="main-head">
        <h1>{t(locale, "parts")}</h1>
        <span className="spacer" />
        {rows.length > 0 && (
          <button type="button" className="btn" onClick={exportCsv}>
            {t(locale, "exportCsv")}
          </button>
        )}
        <button
          type="button"
          className="btn primary"
          onClick={() => setEditing("new")}
        >
          {t(locale, "newPart")}
        </button>
      </div>
      {error && <LoadError message={error} onRetry={() => void load()} />}
      <div className="toolbar">
        <input
          className="search"
          value={q}
          placeholder={t(locale, "search")}
          aria-label={t(locale, "search")}
          onChange={(e) => setQ(e.target.value)}
        />
        <Checkbox checked={lowOnly} onChange={setLowOnly}>
          {t(locale, "onlyLowStock")}
        </Checkbox>
      </div>
      <div className="panel table-wrap">
        {loading ? (
          <div className="empty-state">{t(locale, "loading")}</div>
        ) : rows.length === 0 && error ? (
          <div className="empty-state">{t(locale, "loadFailed")}</div>
        ) : rows.length === 0 && filtered ? (
          <div className="empty-state">
            <p>{t(locale, "noResults")}</p>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setQ("");
                setLowOnly(false);
              }}
            >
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
              {t(locale, "newPart")}
            </button>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t(locale, "part")}</th>
                <th>{t(locale, "sku")}</th>
                <th className="num">{t(locale, "stock")}</th>
                <th className="num">{t(locale, "minStock")}</th>
                <th className="num">{t(locale, "price")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    <span className="with-thumb">
                      <Thumb src={p.photo} alt={p.name} />
                      <span>
                        <span className="strong">{p.name}</span>
                        {p.brand && (
                          <span className="cell-sub"> · {p.brand}</span>
                        )}
                        {p.stock <= p.minStock && (
                          <>
                            <br />
                            <span className="chip">
                              <span
                                className="dot"
                                style={{ background: "var(--warn)" }}
                              />
                              {t(locale, "lowStock")}
                            </span>
                          </>
                        )}
                      </span>
                    </span>
                  </td>
                  <td>{p.sku || "—"}</td>
                  <td className="num strong">{p.stock}</td>
                  <td className="num">{p.minStock}</td>
                  <td className="num">{money(p.priceCents, locale)}</td>
                  <td className="num">
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => setEditing(p)}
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
        <PartModal
          locale={locale}
          part={editing === "new" ? null : editing}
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
