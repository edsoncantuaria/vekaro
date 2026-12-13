import { useEffect, useState } from "react";
import { api, money, type Locale } from "./api";
import { t } from "./i18n";
import { Select, StatusChip, Thumb } from "./components";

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
export function ReportPanel({ locale }: { locale: Locale }) {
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
  useEffect(() => {
    void api<Report>(`/api/report?month=${month}`)
      .then(setReport)
      .catch((e: Error) => setError(e.message));
  }, [month]);
  return (
    <>
      <div className="main-head">
        <h1>{t(locale, "report")}</h1>
        <span className="spacer" />
        <div style={{ minWidth: 200 }}>
          <Select
            ariaLabel={t(locale, "month")}
            value={month}
            onChange={setMonth}
            options={months}
          />
        </div>
      </div>
      {error && <div className="error-box">{error}</div>}
      {report && (
        <>
          <div className="metrics">
            <div className="metric">
              <div className="label">{t(locale, "received")}</div>
              <div className="value">{money(report.receivedCents, locale)}</div>
            </div>
            <div className="metric">
              <div className="label">{t(locale, "deliveredWord")}</div>
              <div className="value">
                {report.delivered} · {money(report.deliveredCents, locale)}
              </div>
            </div>
            <div className="metric">
              <div className="label">{t(locale, "ticket")}</div>
              <div className="value">{money(report.ticketCents, locale)}</div>
            </div>
            <div className="metric">
              <div className="label">{t(locale, "receivable")}</div>
              <div className="value">
                {money(report.receivableCents, locale)}
              </div>
            </div>
          </div>
          <div className="two-col">
            <div className="panel" style={{ padding: 16 }}>
              <h3>{t(locale, "byStatus")}</h3>
              {report.byStatus.length === 0 ? (
                <p className="muted">{t(locale, "empty")}</p>
              ) : (
                report.byStatus.map((row) => (
                  <div className="item-row" key={row.status}>
                    <StatusChip status={row.status} locale={locale} />
                    <span style={{ flex: 1 }} />
                    <strong>{row.n}</strong>
                  </div>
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
                  <div className="item-row" key={row.id}>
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
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
