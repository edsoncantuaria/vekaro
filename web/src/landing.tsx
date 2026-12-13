import { useEffect, useState } from "react";
import { api, money, plateFmt, type Locale } from "./api";
import { t, type Key } from "./i18n";
import { Logo, StatusChip } from "./components";
import { PlansGrid, type Plans } from "./panels-manage";

export function Landing({
  locale,
  localeSelect,
  onStart,
  onEnter,
}: {
  locale: Locale;
  localeSelect: React.ReactNode;
  onStart: () => void;
  onEnter: () => void;
}) {
  const [plans, setPlans] = useState<Plans>({});
  useEffect(() => {
    void api<{ plans: Plans }>("/api/plans")
      .then((d) => setPlans(d.plans))
      .catch(() => undefined);
  }, []);
  const sample = [
    {
      n: 128,
      plate: "BRA2E19",
      vehicle: "Fiat Toro Volcano",
      customer: "Marina Duarte",
      status: "in_progress",
      total: 184000,
      balance: 92000,
    },
    {
      n: 127,
      plate: "FJK4A08",
      vehicle: "VW Polo Highline",
      customer: "Roberto Sales",
      status: "awaiting_approval",
      total: 96500,
      balance: 96500,
    },
    {
      n: 126,
      plate: "QWE7H42",
      vehicle: "Toyota Corolla Altis",
      customer: "Ana Beatriz Lima",
      status: "ready",
      total: 132000,
      balance: 0,
    },
  ];
  return (
    <div className="landing">
      <header className="landing-top">
        <span className="brand">
          <Logo />
          Krevta
        </span>
        <span className="spacer" />
        {localeSelect}
        <button type="button" className="btn landing-enter" onClick={onEnter}>
          {t(locale, "enter")}
        </button>
      </header>
      <main className="landing-main">
        <section className="hero">
          <p className="eyebrow">{t(locale, "tagline")}</p>
          <h1>{t(locale, "heroTitle")}</h1>
          <p>{t(locale, "heroBody")}</p>
          <div className="hero-actions">
            <button type="button" className="btn primary" onClick={onStart}>
              {t(locale, "start")}
            </button>
            <button type="button" className="btn" onClick={onEnter}>
              {t(locale, "enter")}
            </button>
          </div>
        </section>
        <h2 style={{ marginTop: 56 }}>{t(locale, "how")}</h2>
        <div className="steps">
          {([1, 2, 3] as const).map((i) => (
            <div className="step" key={i}>
              <h3>
                <span className="num">{i}</span>
                {t(locale, `step${i}t` as Key)}
              </h3>
              <p>{t(locale, `step${i}b` as Key)}</p>
            </div>
          ))}
        </div>
        <p className="section-label">{t(locale, "sample")}</p>
        <div className="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t(locale, "order")}</th>
                <th>{t(locale, "vehicle")}</th>
                <th className="col-hide-mobile">{t(locale, "customer")}</th>
                <th>{t(locale, "status")}</th>
                <th className="num col-hide-mobile">{t(locale, "total")}</th>
                <th className="num">{t(locale, "balance")}</th>
              </tr>
            </thead>
            <tbody>
              {sample.map((row) => (
                <tr key={row.n}>
                  <td className="strong">#{row.n}</td>
                  <td>
                    <span className="strong plate-cell">
                      {plateFmt(row.plate)}
                    </span>
                    <br />
                    <span className="cell-sub">{row.vehicle}</span>
                  </td>
                  <td className="col-hide-mobile">{row.customer}</td>
                  <td>
                    <StatusChip status={row.status} locale={locale} />
                  </td>
                  <td className="num col-hide-mobile">
                    {money(row.total, locale)}
                  </td>
                  <td className="num">{money(row.balance, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="section-label">{t(locale, "plans")}</p>
        <PlansGrid locale={locale} plans={plans} onPick={onStart} />
      </main>
    </div>
  );
}
