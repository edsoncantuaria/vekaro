import { useCallback, useEffect, useState } from "react";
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
import {
  SESSION_EXPIRED,
  api,
  ApiError,
  errorText,
  post,
  put,
  type Company,
  type Locale,
  type User,
} from "./api";
import { t, type Key } from "./i18n";
import { Logo, Modal } from "./components";
import { useToast } from "./feedback";
import { LocaleContext } from "./locale";
import { useDismiss } from "./layers";
import { LoadError } from "./parts-ui";
import { NO_FILTERS, type OrderFilters } from "./order-filters";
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
  const toast = useToast();
  const [locale, setLocale] = useState<Locale>(
    (localStorage.getItem("vekaro-locale") as Locale) || "pt-BR",
  );
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [checked, setChecked] = useState(false);
  const [view, setView] = useState<View>("orders");
  const [authMode, setAuthMode] = useState<
    "" | "login" | "register" | "forgot" | "reset"
  >("");
  const [filters, setFilters] = useState<OrderFilters>(NO_FILTERS);
  const [moreOpen, setMoreOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState<"" | "gestao" | "conta">("");
  const [createRequested, setCreateRequested] = useState(false);
  const [vehicleQuery, setVehicleQuery] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [bootError, setBootError] = useState("");
  const navRef = useDismiss<HTMLElement>(menuOpen !== "", () =>
    setMenuOpen(""),
  );
  const onCreateHandled = useCallback(() => setCreateRequested(false), []);
  /** Troca de tela pela navegação: atalhos vindos de outra tela não ficam presos. */
  function go(next: View) {
    setVehicleQuery("");
    setLowStockOnly(false);
    setMenuOpen("");
    setMoreOpen(false);
    setView(next);
  }
  const quoteToken = window.location.pathname.startsWith("/orcamento/")
    ? decodeURIComponent(window.location.pathname.slice("/orcamento/".length))
    : "";
  const resetToken =
    new URLSearchParams(window.location.search).get("reset") ?? "";

  const loadBoot = useCallback(async () => {
    try {
      const data = await api<Bootstrap>("/api/bootstrap");
      setBoot(data);
      setBootError("");
      if (data.user.locale) setLocale(data.user.locale);
    } catch (e) {
      // Só a falta de sessão volta à página pública; falha de rede não desloga.
      if (e instanceof ApiError && e.status === 401) setBoot(null);
      else setBootError(errorText(e));
    } finally {
      setChecked(true);
    }
  }, []);
  useEffect(() => {
    if (!quoteToken) void loadBoot();
    else setChecked(true);
    if (resetToken) setAuthMode("reset");
  }, [loadBoot, quoteToken, resetToken]);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  useEffect(() => {
    const expired = () => {
      setBoot((current) => {
        if (current) setAuthMode("login");
        return null;
      });
    };
    window.addEventListener(SESSION_EXPIRED, expired);
    return () => window.removeEventListener(SESSION_EXPIRED, expired);
  }, []);
  useEffect(() => {
    const billing = new URLSearchParams(window.location.search).get("billing");
    if (!billing) return;
    const lang = (localStorage.getItem("vekaro-locale") as Locale) || "pt-BR";
    if (billing === "ok") toast.success(t(lang, "billingReturnOk"));
    else toast.warn(t(lang, "billingReturnCancel"));
    window.history.replaceState(null, "", window.location.pathname);
  }, [toast]);

  function signOut() {
    void post("/api/auth/logout", {})
      .then(() => {
        setBoot(null);
        setFilters(NO_FILTERS);
        go("orders");
      })
      .catch((e: unknown) => toast.error(errorText(e)));
  }

  function changeLocale(next: Locale) {
    setLocale(next);
    localStorage.setItem("vekaro-locale", next);
    if (boot)
      void put("/api/me/locale", { locale: next }).catch((e: unknown) =>
        toast.error(errorText(e)),
      );
  }
  const localeSelect = (
    <LanguagePicker
      ariaLabel={t(locale, "myLanguage")}
      value={locale}
      onChange={(v) => changeLocale(v as Locale)}
    />
  );

  if (quoteToken)
    return (
      <LocaleContext.Provider value={locale}>
        <QuotePage tokenValue={quoteToken} locale={locale} />
      </LocaleContext.Provider>
    );
  if (!checked)
    return <div className="center-page">{t(locale, "loading")}</div>;

  if (!boot && bootError)
    return (
      <LocaleContext.Provider value={locale}>
        <div className="center-page">
          <div className="center-card">
            <LoadError message={bootError} onRetry={() => void loadBoot()} />
          </div>
        </div>
      </LocaleContext.Provider>
    );

  if (!boot) {
    return (
      <LocaleContext.Provider value={locale}>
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
            onMode={(mode) => {
              if (authMode === "reset")
                window.history.replaceState(null, "", "/");
              setAuthMode(mode);
            }}
            onDone={() => {
              setAuthMode("");
              void loadBoot();
            }}
          />
        )}
      </LocaleContext.Provider>
    );
  }

  const mobileMain: View[] = ["orders", "agenda", "customers", "parts"];
  return (
    <LocaleContext.Provider value={locale}>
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
            {NAV.filter((n) => n.group !== "Gestão").map((n) => (
              <button
                type="button"
                key={n.view}
                className={
                  view === n.view ? "topnav-item active" : "topnav-item"
                }
                onClick={() => go(n.view)}
              >
                {t(locale, n.key)}
              </button>
            ))}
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
                onClick={() =>
                  setMenuOpen(menuOpen === "gestao" ? "" : "gestao")
                }
              >
                {t(locale, "management")}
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
                        onClick={() => go(n.view)}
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
              setFilters({ ...NO_FILTERS, q: filters.q });
              go("orders");
            }}
          >
            <Search size={16} aria-hidden="true" />
            <input
              value={filters.q}
              placeholder={t(locale, "searchOrders")}
              aria-label={t(locale, "searchOrders")}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
            />
          </form>
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              go("orders");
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
                  onClick={signOut}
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
              locale={locale}
              filters={filters}
              onFilters={setFilters}
              createRequested={createRequested}
              onCreateHandled={onCreateHandled}
              onChanged={() => void loadBoot()}
            />
          )}
          {view === "agenda" && <AgendaPanel locale={locale} />}
          {view === "customers" && (
            <CustomersPanel
              locale={locale}
              onShowVehicles={(name) => {
                go("vehicles");
                setVehicleQuery(name);
              }}
            />
          )}
          {view === "vehicles" && (
            <VehiclesPanel locale={locale} initialQuery={vehicleQuery} />
          )}
          {view === "parts" && (
            <PartsPanel locale={locale} initialLowOnly={lowStockOnly} />
          )}
          {view === "team" && <TeamPanel locale={locale} />}
          {view === "report" && (
            <ReportPanel
              locale={locale}
              onOpenOrders={(status) => {
                setFilters({ ...NO_FILTERS, status });
                go("orders");
              }}
              onOpenReceivable={() => {
                setFilters({ ...NO_FILTERS, balance: true });
                go("orders");
              }}
              onOpenParts={() => {
                go("parts");
                setLowStockOnly(true);
              }}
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
                onClick={() => go(v)}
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
                  onClick={() => go(n.view)}
                >
                  {t(locale, n.key)}
                </button>
              ))}
              {localeSelect}
              <button type="button" className="btn" onClick={signOut}>
                {t(locale, "signOut")}
              </button>
            </div>
          </Modal>
        )}
      </div>
    </LocaleContext.Provider>
  );
}
