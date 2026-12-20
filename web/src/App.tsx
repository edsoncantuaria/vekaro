import { useCallback, useEffect, useRef, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  Car,
  ChevronDown,
  ClipboardList,
  CreditCard,
  Package,
  Plus,
  Search,
  Store,
  Users,
  Wrench,
} from "lucide-react";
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

const NAV_ICONS: Record<View, typeof ClipboardList> = {
  orders: ClipboardList,
  agenda: CalendarDays,
  customers: Users,
  vehicles: Car,
  parts: Package,
  team: Wrench,
  report: BarChart3,
  plan: CreditCard,
  shop: Store,
};
const NAV: { view: View; key: Key; group: string }[] = [
  { view: "orders", key: "orders", group: "Oficina" },
  { view: "agenda", key: "agenda", group: "Oficina" },
  { view: "customers", key: "customers", group: "Cadastros" },
  { view: "vehicles", key: "vehicles", group: "Cadastros" },
  { view: "parts", key: "parts", group: "Cadastros" },
  { view: "team", key: "team", group: "Gestão" },
  { view: "report", key: "report", group: "Gestão" },
  { view: "plan", key: "plan", group: "Gestão" },
  { view: "shop", key: "shop", group: "Gestão" },
];

export default function App() {
  const [locale, setLocale] = useState<Locale>(
    (localStorage.getItem("vekaro-locale") as Locale) || "pt-BR",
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
  const [menuOpen, setMenuOpen] = useState<"" | "gestao" | "conta">("");
  const [navQuery, setNavQuery] = useState("");
  const [createRequested, setCreateRequested] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node))
        setMenuOpen("");
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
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
    localStorage.setItem("vekaro-locale", next);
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
      <header className="topbar" ref={navRef}>
        <div className="brand">
          <span className="logo-badge" aria-hidden="true">
            <Logo size={16} />
          </span>
          <span className="wordmark">Vekaro</span>
          <span className="shop-name">{boot.company.name}</span>
        </div>
        <nav className="topnav" aria-label="Vekaro">
          {NAV.filter((n) => n.group !== "Gestão").map((n, i) => {
            return (
              <button
                type="button"
                key={n.view}
                className={
                  view === n.view ? "topnav-item active" : "topnav-item"
                }
                onClick={() => setView(n.view)}
              >
                <span className="idx" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {t(locale, n.key)}
                {n.view === "orders" && boot.usage.openOrders > 0 && (
                  <span className="count">{boot.usage.openOrders}</span>
                )}
                {n.view === "parts" && boot.usage.lowStock > 0 && (
                  <span className="count">{boot.usage.lowStock}</span>
                )}
              </button>
            );
          })}
          <div className="topnav-menu">
            <button
              type="button"
              className={
                NAV.some((n) => n.group === "Gestão" && n.view === view)
                  ? "topnav-item active"
                  : "topnav-item"
              }
              aria-haspopup="menu"
              aria-expanded={menuOpen === "gestao"}
              onClick={() => setMenuOpen(menuOpen === "gestao" ? "" : "gestao")}
            >
              Gestão
              <ChevronDown size={14} aria-hidden="true" />
            </button>
            {menuOpen === "gestao" && (
              <div className="menu-pop" role="menu">
                {NAV.filter((n) => n.group === "Gestão").map((n) => {
                  const Icon = NAV_ICONS[n.view];
                  return (
                    <button
                      type="button"
                      key={n.view}
                      role="menuitem"
                      className={
                        view === n.view ? "menu-item active" : "menu-item"
                      }
                      onClick={() => {
                        setView(n.view);
                        setMenuOpen("");
                      }}
                    >
                      <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
                      {t(locale, n.key)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </nav>
        <span className="spacer" />
        <form
          className="nav-search"
          onSubmit={(e) => {
            e.preventDefault();
            setOrdersStatus("");
            setView("orders");
          }}
        >
          <Search size={16} aria-hidden="true" />
          <input
            value={navQuery}
            placeholder={t(locale, "searchOrders")}
            aria-label={t(locale, "searchOrders")}
            onChange={(e) => setNavQuery(e.target.value)}
          />
        </form>
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            setView("orders");
            setCreateRequested(true);
          }}
        >
          <Plus size={16} aria-hidden="true" />
          {t(locale, "newOrder")}
        </button>
        <div className="topnav-menu">
          <button
            type="button"
            className="user-chip"
            aria-haspopup="menu"
            aria-expanded={menuOpen === "conta"}
            onClick={() => setMenuOpen(menuOpen === "conta" ? "" : "conta")}
          >
            <span className="avatar" aria-hidden="true">
              {boot.user.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="user-name">{boot.user.name}</span>
            <ChevronDown size={14} aria-hidden="true" />
          </button>
          {menuOpen === "conta" && (
            <div className="menu-pop right" role="menu">
              <div className="menu-head">
                <div className="strong">{boot.user.name}</div>
                <div className="muted">{boot.user.email}</div>
              </div>
              <div className="menu-lang">{localeSelect}</div>
              <button
                type="button"
                role="menuitem"
                className="menu-item"
                onClick={() =>
                  void post("/api/auth/logout", {}).then(() => {
                    setBoot(null);
                    setView("orders");
                    setMenuOpen("");
                  })
                }
              >
                {t(locale, "signOut")}
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="main">
        {view === "orders" && (
          <OrdersPanel
            key={`${ordersStatus}|${navQuery}`}
            locale={locale}
            toast={toast}
            initialStatus={ordersStatus}
            initialQuery={navQuery}
            createRequested={createRequested}
            onCreateHandled={() => setCreateRequested(false)}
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
      <nav className="mobile-bar" aria-label="Vekaro">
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
        <Modal title="Vekaro" onClose={() => setMoreOpen(false)}>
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
