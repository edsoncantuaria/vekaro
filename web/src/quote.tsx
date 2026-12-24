import { useCallback, useEffect, useState } from "react";
import { api, errorText, money, plateFmt, post, type Locale } from "./api";
import { t } from "./i18n";
import { Field, Logo, StatusChip } from "./components";
import { LoadError, PhoneLink } from "./parts-ui";
import { maskPhone } from "./masks";

interface PublicQuote {
  company: { name: string; logo: string; phone: string; address: string };
  order: {
    number: number;
    status: string;
    complaint: string;
    diagnosis: string;
    plate: string;
    brand: string;
    model: string;
    vehiclePhoto: string;
    customerName: string;
    items: {
      kind: string;
      description: string;
      qty: number;
      unitPriceCents: number;
    }[];
    laborCents: number;
    partsCents: number;
    discountCents: number;
    totalCents: number;
    decidedBy: string;
    decidedAt: string;
  };
}
export function QuotePage({
  tokenValue,
  locale,
}: {
  tokenValue: string;
  locale: Locale;
}) {
  const [data, setData] = useState<PublicQuote | null>(null);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    setError("");
    void api<PublicQuote>(`/api/public/quote/${encodeURIComponent(tokenValue)}`)
      .then((d) => {
        setData(d);
        setName(d.order.customerName);
      })
      .catch((e: unknown) => setError(errorText(e)));
  }, [tokenValue]);
  useEffect(load, [load]);
  async function decide(decision: string) {
    if (busy) return;
    if (name.trim().length < 2) {
      setError(t(locale, "nameRequired"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await post(
        `/api/public/quote/${encodeURIComponent(tokenValue)}/decision`,
        {
          decision,
          name,
        },
      );
      setDone(
        decision === "approved"
          ? t(locale, "quoteApproved")
          : t(locale, "quoteRejected"),
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="center-page">
      <div className="center-card wide">
        <div className="brand" style={{ marginBottom: 16 }}>
          <Logo />
          Vekaro
        </div>
        {error && !data && <LoadError message={error} onRetry={load} />}
        {error && data && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}
        {!data && !error && <p>{t(locale, "loading")}</p>}
        {data && (
          <>
            <p className="eyebrow">{data.company.name}</p>
            <h1 style={{ fontSize: 22 }}>
              {t(locale, "quoteTitle")} · {t(locale, "order")} #
              {data.order.number}
            </h1>
            <p className="muted">
              {data.order.brand} {data.order.model} ·{" "}
              {plateFmt(data.order.plate)} · {data.order.customerName}
            </p>
            {data.order.vehiclePhoto && (
              <img
                className="quote-photo"
                src={data.order.vehiclePhoto}
                alt={plateFmt(data.order.plate)}
              />
            )}
            {data.order.complaint && (
              <p>
                <strong>{t(locale, "complaint")}:</strong>{" "}
                {data.order.complaint}
              </p>
            )}
            {data.order.diagnosis && (
              <p>
                <strong>{t(locale, "diagnosis")}:</strong>{" "}
                {data.order.diagnosis}
              </p>
            )}
            <table>
              <tbody>
                {data.order.items.map((item, i) => (
                  <tr key={i}>
                    <td>
                      {item.description}
                      <span className="cell-sub">
                        {" "}
                        ·{" "}
                        {item.kind === "labor"
                          ? t(locale, "labor")
                          : t(locale, "part")}
                      </span>
                    </td>
                    <td className="num">
                      {item.qty} × {money(item.unitPriceCents, locale)}
                    </td>
                    <td className="num">
                      {money(
                        Math.round(item.qty * item.unitPriceCents),
                        locale,
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="totals">
              <div className="row">
                <span>{t(locale, "labor")}</span>
                <span>{money(data.order.laborCents, locale)}</span>
              </div>
              <div className="row">
                <span>{t(locale, "partsWord")}</span>
                <span>{money(data.order.partsCents, locale)}</span>
              </div>
              {data.order.discountCents > 0 && (
                <div className="row">
                  <span>{t(locale, "discount")}</span>
                  <span>−{money(data.order.discountCents, locale)}</span>
                </div>
              )}
              <div className="row grand">
                <span>{t(locale, "total")}</span>
                <span>{money(data.order.totalCents, locale)}</span>
              </div>
            </div>
            {done ? (
              <div className="notice-box" style={{ marginTop: 16 }}>
                {done}
              </div>
            ) : data.order.status !== "awaiting_approval" ? (
              <div className="notice-box" style={{ marginTop: 16 }}>
                {t(locale, "quoteAnswered")}{" "}
                <StatusChip status={data.order.status} locale={locale} />
              </div>
            ) : (
              <div style={{ display: "grid", gap: 12, marginTop: 18 }}>
                <Field label={t(locale, "yourNameQuote")}>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </Field>
                <div className="actions-row">
                  <button
                    type="button"
                    className="btn primary"
                    disabled={busy}
                    onClick={() => void decide("approved")}
                  >
                    {t(locale, "approveQuote")}
                  </button>
                  <button
                    type="button"
                    className="btn danger"
                    disabled={busy}
                    onClick={() => void decide("rejected")}
                  >
                    {t(locale, "rejectQuote")}
                  </button>
                </div>
              </div>
            )}
            {(data.company.phone || data.company.address) && (
              <p className="muted" style={{ marginTop: 18 }}>
                {data.company.phone && (
                  <PhoneLink phone={maskPhone(data.company.phone)} />
                )}
                {data.company.phone && data.company.address ? " · " : ""}
                {data.company.address}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
