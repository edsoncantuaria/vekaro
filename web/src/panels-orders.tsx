import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { dateFmt, money, plateFmt, type Locale, type Order } from "./api";
import { t } from "./i18n";
import {
  Checkbox,
  Select,
  StateChevron,
  StatusChip,
  Thumb,
} from "./components";
import { Inspector } from "./inspector";
import { NewOrderModal } from "./new-order-modal";
import { LoadError } from "./parts-ui";
import {
  mechanicLabel,
  useDebounced,
  useList,
  type Mechanic,
} from "./shop-shared";
import { MechanicModal } from "./team-modals";
import { csvMoney, downloadCsv } from "./csv";
import { NO_FILTERS, ordersPath, type OrderFilters } from "./order-filters";

const STATUSES = [
  "quote",
  "awaiting_approval",
  "approved",
  "rejected",
  "in_progress",
  "ready",
  "delivered",
  "cancelled",
] as const;

export function OrdersPanel({
  locale,
  onChanged,
  filters,
  onFilters,
  createRequested = false,
  onCreateHandled,
}: {
  locale: Locale;
  onChanged: () => void;
  filters: OrderFilters;
  onFilters: (next: OrderFilters) => void;
  createRequested?: boolean;
  onCreateHandled?: () => void;
}) {
  const q = useDebounced(filters.q);
  const {
    rows: orders,
    error,
    loading,
    load,
  } = useList<Order>(ordersPath({ ...filters, q }), "orders");
  const mechanics = useList<Mechanic>("/api/mechanics", "mechanics");
  // A ordem aberta continua no inspetor mesmo quando o filtro deixa de listá-la.
  const [selected, setSelected] = useState<Order | null>(null);
  const [creating, setCreating] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [addingMechanic, setAddingMechanic] = useState(false);
  const filtered = Object.entries(filters).some(([, value]) => value);
  const set = (patch: Partial<OrderFilters>) =>
    onFilters({ ...filters, ...patch });

  useEffect(() => {
    if (!createRequested) return;
    setCreating(true);
    onCreateHandled?.();
  }, [createRequested, onCreateHandled]);

  function exportCsv() {
    downloadCsv(t(locale, "orders"), [
      [
        t(locale, "order"),
        t(locale, "date"),
        t(locale, "plate"),
        t(locale, "vehicle"),
        t(locale, "customer"),
        t(locale, "phone"),
        t(locale, "mechanic"),
        t(locale, "status"),
        t(locale, "total"),
        t(locale, "paid"),
        t(locale, "balance"),
      ],
      ...orders.map((o) => [
        o.number,
        dateFmt(o.createdAt, locale),
        plateFmt(o.plate),
        `${o.brand} ${o.model}`.trim(),
        o.customerName,
        o.customerPhone,
        o.mechanicName ?? "",
        t(locale, o.status as (typeof STATUSES)[number]),
        csvMoney(o.totalCents),
        csvMoney(o.paidCents),
        csvMoney(o.balanceCents),
      ]),
    ]);
  }

  return (
    <>
      <div className="main-head">
        <h1>{t(locale, "orders")}</h1>
        <span className="spacer" />
        {orders.length > 0 && (
          <button type="button" className="btn" onClick={exportCsv}>
            <Download size={15} aria-hidden="true" />
            {t(locale, "exportCsv")}
          </button>
        )}
      </div>
      {error && <LoadError message={error} onRetry={() => void load()} />}
      <div className="toolbar">
        <input
          className="search"
          value={filters.q}
          placeholder={t(locale, "searchOrders")}
          aria-label={t(locale, "searchOrders")}
          onChange={(e) => set({ q: e.target.value })}
        />
        <button
          type="button"
          className="btn filters-toggle"
          aria-expanded={showFilters}
          onClick={() => setShowFilters(!showFilters)}
        >
          {t(locale, "filters")}
          <StateChevron open={showFilters} />
        </button>
        <div className={showFilters ? "toolbar-extra open" : "toolbar-extra"}>
          <Select
            ariaLabel={t(locale, "status")}
            value={filters.status}
            onChange={(status) => set({ status })}
            options={[
              { value: "", label: t(locale, "allStatuses") },
              ...STATUSES.map((s) => ({ value: s, label: t(locale, s) })),
            ]}
          />
          <Select
            ariaLabel={t(locale, "filterMechanic")}
            value={filters.mechanicId}
            onChange={(mechanicId) => set({ mechanicId })}
            options={[
              { value: "", label: t(locale, "allMechanics") },
              ...mechanics.rows.map((m) => ({
                value: m.id,
                label: mechanicLabel(m, locale),
              })),
            ]}
            action={
              mechanics.empty
                ? {
                    note: t(locale, "noMechanicYet"),
                    label: t(locale, "newMechanic"),
                    onSelect: () => setAddingMechanic(true),
                  }
                : undefined
            }
          />
          <Select
            ariaLabel={t(locale, "period")}
            value={filters.period}
            onChange={(period) =>
              set({ period: period as OrderFilters["period"] })
            }
            options={[
              { value: "", label: t(locale, "anyDate") },
              { value: "month", label: t(locale, "thisMonth") },
              { value: "30", label: t(locale, "last30") },
              { value: "90", label: t(locale, "last90") },
            ]}
          />
          <Checkbox
            checked={filters.balance}
            onChange={(balance) => set({ balance })}
          >
            {t(locale, "openBalance")}
          </Checkbox>
          {filtered && (
            <button
              type="button"
              className="btn ghost"
              onClick={() => onFilters(NO_FILTERS)}
            >
              {t(locale, "clearFilters")}
            </button>
          )}
        </div>
      </div>
      <div className="orders-layout">
        <div className="panel table-wrap">
          {loading ? (
            <div className="empty-state">{t(locale, "loading")}</div>
          ) : orders.length === 0 && error ? (
            <div className="empty-state">{t(locale, "loadFailed")}</div>
          ) : orders.length === 0 && filtered ? (
            <div className="empty-state">
              <p>{t(locale, "noResults")}</p>
              <button
                type="button"
                className="btn"
                onClick={() => onFilters(NO_FILTERS)}
              >
                {t(locale, "clearFilters")}
              </button>
            </div>
          ) : orders.length === 0 ? (
            <div className="empty-state">
              <p>{t(locale, "noOrders")}</p>
              <button
                type="button"
                className="btn primary"
                onClick={() => setCreating(true)}
              >
                {t(locale, "newOrder")}
              </button>
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>{t(locale, "order")}</th>
                  <th>{t(locale, "vehicle")}</th>
                  <th className="col-hide-mobile">{t(locale, "customer")}</th>
                  <th>{t(locale, "status")}</th>
                  <th className="col-promised">{t(locale, "promised")}</th>
                  <th className="num col-hide-mobile">{t(locale, "total")}</th>
                  <th className="num">{t(locale, "balance")}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr
                    key={o.id}
                    className={
                      o.id === selected?.id ? "clickable selected" : "clickable"
                    }
                    tabIndex={0}
                    onClick={() => setSelected(o)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") setSelected(o);
                    }}
                  >
                    <td className="strong">#{o.number}</td>
                    <td>
                      <span className="with-thumb">
                        <Thumb src={o.vehiclePhoto} alt={plateFmt(o.plate)} />
                        <span>
                          <span className="strong plate-cell">
                            {plateFmt(o.plate)}
                          </span>
                          <br />
                          <span className="cell-sub">
                            {o.brand} {o.model}
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="col-hide-mobile">{o.customerName}</td>
                    <td>
                      <StatusChip status={o.status} locale={locale} />
                    </td>
                    <td className="col-promised">
                      {o.promisedAt ? dateFmt(o.promisedAt, locale) : "—"}
                    </td>
                    <td className="num col-hide-mobile">
                      {money(o.totalCents, locale)}
                    </td>
                    <td className="num">{money(o.balanceCents, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {selected && (
          <Inspector
            key={selected.id}
            order={selected}
            locale={locale}
            onClose={() => setSelected(null)}
            onChanged={() => {
              void load();
              void mechanics.load();
              onChanged();
            }}
          />
        )}
      </div>
      {creating && (
        <NewOrderModal
          locale={locale}
          onClose={() => {
            setCreating(false);
            void mechanics.load();
          }}
          onCreated={(order) => {
            setCreating(false);
            setSelected(order);
            void load();
            void mechanics.load();
            onChanged();
          }}
        />
      )}
      {addingMechanic && (
        <MechanicModal
          locale={locale}
          mechanic={null}
          onClose={() => setAddingMechanic(false)}
          onDone={() => {
            setAddingMechanic(false);
            void mechanics.load();
          }}
        />
      )}
    </>
  );
}
