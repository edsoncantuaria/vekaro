import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorText, money, type Locale } from "./api";
import { t } from "./i18n";
import { Select, StatusChip, Thumb } from "./components";
import { LoadError } from "./parts-ui";
import { csvMoney, downloadCsv } from "./csv";

interface Report {
  month: string;
  receivedCents: number;
  payments: number;
  delivered: number;
  deliveredCents: number;
  ticketCents: number;
  opened: number;
  receivableCents: number;
  byStatus: { status: string; n: number }[];
  topParts: { description: string; qty: number; totalCents: number }[];
  byMechanic: { name: string; orders: number }[];
  lowStock: {
    id: string;
    name: string;
    sku: string;
    stock: number;
    minStock: number;
    photo: string;
  }[];
}
export function ReportPanel({
  locale,
  onOpenOrders,
  onOpenReceivable,
  onOpenParts,
}: {
  locale: Locale;
  onOpenOrders: (status: string) => void;
  onOpenReceivable: () => void;
  onOpenParts: () => void;
}) {
  const now = new Date();
  const [month, setMonth] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`,
  );
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const months: { value: string; label: string }[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleDateString(locale === "pt-BR" ? "pt-BR" : locale, {
        month: "long",
        year: "numeric",
      }),
    });
  }
  const latest = useRef(0);
  const load = useCallback(() => {
    const request = ++latest.current;
    setError("");
    setReport(null);
    void api<Report>(`/api/report?month=${month}`)
      .then((data) => {
        if (request === latest.current) setReport(data);
      })
      .catch((e: unknown) => {
        if (request === latest.current) setError(errorText(e));
      });
  }, [month]);
  useEffect(load, [load]);

  function exportCsv(data: Report) {
    downloadCsv(`${t(locale, "report")} ${data.month}`, [
      [t(locale, "month"), data.month],
      [t(locale, "received"), csvMoney(data.receivedCents)],
      [t(locale, "deliveredWord"), data.delivered],
      [t(locale, "total"), csvMoney(data.deliveredCents)],
      [t(locale, "ticket"), csvMoney(data.ticketCents)],
      [t(locale, "opened"), data.opened],
      [t(locale, "receivable"), csvMoney(data.receivableCents)],
      [],
      [t(locale, "topParts"), t(locale, "qty"), t(locale, "total")],
      ...data.topParts.map((r) => [
        r.description,
        r.qty,
        csvMoney(r.totalCents),
      ]),
      [],
      [t(locale, "byMechanic"), t(locale, "orders")],
      ...data.byMechanic.map((r) => [r.name, r.orders]),
    ]);
  }
  return (
    <>
      <div className="main-head">
        <h1>{t(locale, "report")}</h1>
        <span className="spacer" />
        {report && (
          <button
            type="button"
            className="btn"
            onClick={() => exportCsv(report)}
          >
            {t(locale, "exportCsv")}
          </button>
        )}
        <div style={{ minWidth: 200 }}>
          <Select
            ariaLabel={t(locale, "month")}
            value={month}
            onChange={setMonth}
            options={months}
          />
        </div>
      </div>
      {error && <LoadError message={error} onRetry={load} />}
      {!report && !error && (
        <div className="panel empty-state">{t(locale, "loading")}</div>
      )}
      {report && (
        <>
          <button
            type="button"
            className="report-exception"
            onClick={onOpenReceivable}
          >
            <span className="label">{t(locale, "receivable")}</span>
            <span className="value">
              {money(report.receivableCents, locale)}
            </span>
          </button>
          <p className="report-line">
            {t(locale, "received")}:{" "}
            <strong>{money(report.receivedCents, locale)}</strong>
            {" · "}
            {t(locale, "deliveredWord")}:{" "}
            <strong>
              {report.delivered} · {money(report.deliveredCents, locale)}
            </strong>
            {" · "}
            {t(locale, "ticket")}:{" "}
            <strong>{money(report.ticketCents, locale)}</strong>
          </p>
          <div className="two-col">
            <div className="panel" style={{ padding: 16 }}>
              <h3>{t(locale, "byStatus")}</h3>
              {report.byStatus.length === 0 ? (
                <p className="muted">{t(locale, "empty")}</p>
              ) : (
                report.byStatus.map((row) => (
                  <button
                    type="button"
                    className="item-row"
                    key={row.status}
                    onClick={() => onOpenOrders(row.status)}
                  >
                    <StatusChip status={row.status} locale={locale} />
                    <span style={{ flex: 1 }} />
                    <strong>{row.n}</strong>
                  </button>
                ))
              )}
              <p className="muted" style={{ marginTop: 12 }}>
                {t(locale, "opened")}: <strong>{report.opened}</strong>
              </p>
            </div>
            <div className="panel" style={{ padding: 16 }}>
              <h3>{t(locale, "topParts")}</h3>
              {report.topParts.length === 0 ? (
                <p className="muted">{t(locale, "empty")}</p>
              ) : (
                report.topParts.map((row) => (
                  <div className="item-row" key={row.description}>
                    <span style={{ flex: 1 }}>{row.description}</span>
                    <span className="muted">{row.qty}×</span>
                    <strong>{money(row.totalCents, locale)}</strong>
                  </div>
                ))
              )}
            </div>
            <div className="panel" style={{ padding: 16 }}>
              <h3>{t(locale, "byMechanic")}</h3>
              {report.byMechanic.length === 0 ? (
                <p className="muted">{t(locale, "empty")}</p>
              ) : (
                report.byMechanic.map((row) => (
                  <div className="item-row" key={row.name}>
                    <span style={{ flex: 1 }}>{row.name}</span>
                    <strong>{row.orders}</strong>
                  </div>
                ))
              )}
            </div>
            <div className="panel" style={{ padding: 16 }}>
              <h3>{t(locale, "lowStock")}</h3>
              {report.lowStock.length === 0 ? (
                <p className="muted">{t(locale, "empty")}</p>
              ) : (
                report.lowStock.map((row) => (
                  <button
                    type="button"
                    className="item-row"
                    key={row.id}
                    onClick={onOpenParts}
                  >
                    <Thumb src={row.photo} alt={row.name} />
                    <span style={{ flex: 1 }}>
                      {row.name}
                      {row.sku && (
                        <span className="cell-sub"> · {row.sku}</span>
                      )}
                    </span>
                    <strong>
                      {row.stock}/{row.minStock}
                    </strong>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
