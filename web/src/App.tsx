import { useCallback, useEffect, useState } from "react";
import { api, post, type Company, type Locale, type User } from "./api";
import { t, type Key } from "./i18n";
import { Logo, Modal, Toast, type ToastAction } from "./components";
import { LanguagePicker } from "./language-picker";
import { OrdersPanel } from "./panels-orders";
import { AgendaPanel } from "./panels-agenda";
import { CustomersPanel } from "./panels-customers";
import { PartsPanel } from "./panels-parts";
import { TeamPanel } from "./panels-team";
import { VehiclesPanel } from "./panels-vehicles";
import { Landing } from "./landing";
import { AuthModal } from "./auth";
import { QuotePage } from "./quote";
import { PlanPanel, ShopPanel, type Plans } from "./panels-manage";
import { ReportPanel } from "./panels-report";

interface Bootstrap {
  user: User;
  company: Company;
  role: string;
  plans: Plans;
  usage: {
    ordersThisMonth: number;
    bays: number;
    mechanics: number;
    lowStock: number;
    openOrders: number;
  };
  mailConfigured: boolean;
}

type View =
  | "orders"
  | "agenda"
  | "customers"
  | "vehicles"
  | "parts"
  | "team"
  | "report"
  | "plan"
  | "shop";

const NAV: { view: View; key: Key; group: string }[] = [
  { view: "orders", key: "orders", group: "Oficina" },
  { view: "agenda", key: "agenda", group: "Oficina" },
  { view: "customers", key: "customers", group: "Cadastros" },
  { view: "vehicles", key: "vehicles", group: "Cadastros" },
  { view: "parts", key: "parts", group: "Cadastros" },
  { view: "team", key: "team", group: "Cadastros" },
  { view: "report", key: "report", group: "Gestão" },
  { view: "plan", key: "plan", group: "Gestão" },
  { view: "shop", key: "shop", group: "Gestão" },
];

export default function App() {
  const [locale, setLocale] = useState<Locale>(
    (localStorage.getItem("krevta-locale") as Locale) || "pt-BR",
  );
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [checked, setChecked] = useState(false);
  const [view, setView] = useState<View>("orders");
  const [authMode, setAuthMode] = useState<
    "" | "login" | "register" | "forgot" | "reset"
  >("");
  const [toastMsg, setToastMsg] = useState("");
  const [toastAction, setToastAction] = useState<ToastAction | undefined>();
  const [ordersStatus, setOrdersStatus] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const quoteToken = window.location.pathname.startsWith("/orcamento/")
    ? decodeURIComponent(window.location.pathname.slice("/orcamento/".length))
    : "";
  const resetToken =
    new URLSearchParams(window.location.search).get("reset") ?? "";

  const toast = useCallback((m: string, action?: ToastAction) => {
    setToastMsg(m);
    setToastAction(action);
    window.setTimeout(() => {
      setToastMsg("");
      setToastAction(undefined);
    }, 6000);
  }, []);

  const loadBoot = useCallback(async () => {
    try {
      const data = await api<Bootstrap>("/api/bootstrap");
      setBoot(data);
      if (data.user.locale) setLocale(data.user.locale);
    } catch {
      setBoot(null);
    } finally {
      setChecked(true);
    }
  }, []);
  useEffect(() => {
    if (!quoteToken) void loadBoot();
    else setChecked(true);
    if (resetToken) setAuthMode("reset");
  }, [loadBoot, quoteToken, resetToken]);

  function changeLocale(next: Locale) {
    setLocale(next);
    localStorage.setItem("krevta-locale", next);
    if (boot)
      void fetch("/api/me/locale", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: next }),
      }).catch(() => undefined);
  }
  const localeSelect = (
    <LanguagePicker
      ariaLabel={t(locale, "myLanguage")}
      value={locale}
      onChange={(v) => changeLocale(v as Locale)}
    />
  );

  if (quoteToken) return <QuotePage tokenValue={quoteToken} locale={locale} />;
  if (!checked)
    return <div className="center-page">{t(locale, "loading")}</div>;

  if (!boot) {
    return (
      <>
        <Landing
          locale={locale}
          localeSelect={localeSelect}
          onStart={() => setAuthMode("register")}
          onEnter={() => setAuthMode("login")}
        />
        {authMode && (
          <AuthModal
            mode={authMode}
            locale={locale}
            resetToken={resetToken}
            onClose={() => setAuthMode("")}
            onMode={setAuthMode}
            onDone={() => {
              setAuthMode("");
              void loadBoot();
            }}
          />
        )}
        <Toast
          message={toastMsg}
          action={toastAction}
          onDismiss={() => {
            setToastMsg("");
            setToastAction(undefined);
          }}
        />
      </>
    );
  }

  const mobileMain: View[] = ["orders", "agenda", "customers", "parts"];
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-seal">
          <div className="brand">
            <span className="sidebar-logo-badge" aria-hidden="true">
              <Logo size={18} />
            </span>
            <span className="sidebar-wordmark">KREVTA</span>
          </div>
          <div className="shop-name">{boot.company.name}</div>
        </div>
        {["Oficina", "Cadastros", "Gestão"].map((group) => (
          <div key={group}>
            <div className="nav-group">{group}</div>
            {NAV.filter((n) => n.group === group).map((n) => (
              <button
                type="button"
                key={n.view}
                className={view === n.view ? "nav-item active" : "nav-item"}
                onClick={() => setView(n.view)}
              >
                {t(locale, n.key)}
                {n.view === "orders" && boot.usage.openOrders > 0 && (
                  <span className="count">{boot.usage.openOrders}</span>
                )}
                {n.view === "parts" && boot.usage.lowStock > 0 && (
                  <span className="count">{boot.usage.lowStock}</span>
                )}
              </button>
            ))}
          </div>
        ))}
        <div className="sidebar-foot">
          {localeSelect}
          <div>
            <div className="strong">{boot.user.name}</div>
            <div className="muted">{boot.user.email}</div>
          </div>
          <button
            type="button"
            className="btn"
            onClick={() =>
              void post("/api/auth/logout", {}).then(() => {
                setBoot(null);
                setView("orders");
              })
            }
          >
            {t(locale, "signOut")}
          </button>
        </div>
      </aside>
      <main className="main">
        {view === "orders" && (
          <OrdersPanel
            key={ordersStatus}
            locale={locale}
            toast={toast}
            initialStatus={ordersStatus}
            onChanged={() => void loadBoot()}
          />
        )}
        {view === "agenda" && <AgendaPanel locale={locale} />}
        {view === "customers" && <CustomersPanel locale={locale} />}
        {view === "vehicles" && <VehiclesPanel locale={locale} />}
        {view === "parts" && <PartsPanel locale={locale} />}
        {view === "team" && <TeamPanel locale={locale} />}
        {view === "report" && (
          <ReportPanel
            locale={locale}
            onOpenOrders={(status) => {
              setOrdersStatus(status);
              setView("orders");
            }}
            onOpenParts={() => setView("parts")}
          />
        )}
        {view === "plan" && (
          <PlanPanel
            locale={locale}
            company={boot.company}
            plans={boot.plans}
            usage={boot.usage}
            onChanged={() => void loadBoot()}
          />
        )}
        {view === "shop" && (
          <ShopPanel
            locale={locale}
            toast={toast}
            company={boot.company}
            onChanged={() => void loadBoot()}
          />
        )}
      </main>
      <nav className="mobile-bar" aria-label="Krevta">
        {mobileMain.map((v) => {
          const item = NAV.find((n) => n.view === v) as (typeof NAV)[number];
          return (
            <button
              type="button"
              key={v}
              className={view === v ? "active" : ""}
              onClick={() => setView(v)}
            >
              {t(locale, item.key)}
            </button>
          );
        })}
        <button type="button" onClick={() => setMoreOpen(true)}>
          {t(locale, "more")}
        </button>
      </nav>
      {moreOpen && (
        <Modal title="Krevta" onClose={() => setMoreOpen(false)}>
          <div className="actions-col">
            {NAV.map((n) => (
              <button
                type="button"
                key={n.view}
                className={view === n.view ? "btn primary" : "btn"}
                onClick={() => {
                  setView(n.view);
                  setMoreOpen(false);
                }}
              >
                {t(locale, n.key)}
              </button>
            ))}
            {localeSelect}
            <button
              type="button"
              className="btn"
              onClick={() =>
                void post("/api/auth/logout", {}).then(() => {
                  setBoot(null);
                  setMoreOpen(false);
                })
              }
            >
              {t(locale, "signOut")}
            </button>
          </div>
        </Modal>
      )}
      <Toast
        message={toastMsg}
        action={toastAction}
        onDismiss={() => {
          setToastMsg("");
          setToastAction(undefined);
        }}
      />
    </div>
  );
}
