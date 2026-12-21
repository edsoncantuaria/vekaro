import { useCallback, useEffect, useState } from "react";
import {
  api,
  dateFmt,
  money,
  plateFmt,
  post,
  type Locale,
  type Order,
} from "./api";
import { t } from "./i18n";
import {
  DateTimeField,
  Field,
  Modal,
  Select,
  StatusChip,
  Thumb,
  type ToastFn,
  SubmitButton,
} from "./components";
import { Inspector } from "./inspector";

export interface Ref {
  id: string;
  name: string;
}
export interface PartRef {
  id: string;
  name: string;
  sku: string;
  stock: number;
  priceCents: number;
  photo: string;
}
export interface VehicleRef {
  id: string;
  plate: string;
  brand: string;
  model: string;
  customerName: string;
}

const STATUSES = [
  "quote",
  "awaiting_approval",
  "approved",
  "rejected",
  "in_progress",
  "ready",
  "delivered",
  "cancelled",
];

export function OrdersPanel({
  locale,
  toast,
  onChanged,
  initialStatus = "",
  initialQuery = "",
  createRequested = false,
  onCreateHandled,
}: {
  locale: Locale;
  toast: ToastFn;
  onChanged: () => void;
  initialStatus?: string;
  initialQuery?: string;
  createRequested?: boolean;
  onCreateHandled?: () => void;
}) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [status, setStatus] = useState(initialStatus);
  const [q, setQ] = useState(initialQuery);
  const [selectedId, setSelectedId] = useState<string>("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await api<{ orders: Order[] }>(
        `/api/orders?status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}`,
      );
      setOrders(data.orders);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [status, q]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!createRequested) return;
    setCreating(true);
    onCreateHandled?.();
  }, [createRequested, onCreateHandled]);

  const selected = orders.find((o) => o.id === selectedId);
  return (
    <>
      <div className="main-head">
        <h1>{t(locale, "orders")}</h1>
        <span className="spacer" />
      </div>
      {error && <div className="error-box">{error}</div>}
      <div className="toolbar">
        <input
          className="search"
          value={q}
          placeholder={t(locale, "searchOrders")}
          aria-label={t(locale, "searchOrders")}
          onChange={(e) => setQ(e.target.value)}
        />
        <Select
          ariaLabel={t(locale, "status")}
          value={status}
          onChange={setStatus}
          options={[
            { value: "", label: t(locale, "allStatuses") },
            ...STATUSES.map((s) => ({
              value: s,
              label: t(locale, s as never),
            })),
          ]}
        />
      </div>
      <div className="orders-layout">
        <div className="panel table-wrap">
          {loading ? (
            <div className="empty-state">{t(locale, "loading")}</div>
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
                      o.id === selectedId ? "clickable selected" : "clickable"
                    }
                    onClick={() => setSelectedId(o.id)}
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
            toast={toast}
            onClose={() => setSelectedId("")}
            onChanged={() => {
              void load();
              onChanged();
            }}
          />
        )}
      </div>
      {creating && (
        <NewOrderModal
          locale={locale}
          onClose={() => setCreating(false)}
          onCreated={(order) => {
            setCreating(false);
            setSelectedId(order.id);
            void load();
            onChanged();
          }}
        />
      )}
    </>
  );
}

function NewOrderModal({
  locale,
  onClose,
  onCreated,
}: {
  locale: Locale;
  onClose: () => void;
  onCreated: (o: Order) => void;
}) {
  const [vehicles, setVehicles] = useState<VehicleRef[]>([]);
  const [mechanics, setMechanics] = useState<Ref[]>([]);
  const [bays, setBays] = useState<Ref[]>([]);
  const [vehicleId, setVehicleId] = useState("");
  const [mechanicId, setMechanicId] = useState("");
  const [bayId, setBayId] = useState("");
  const [complaint, setComplaint] = useState("");
  const [km, setKm] = useState("");
  const [promisedAt, setPromisedAt] = useState("");
  const [error, setError] = useState("");
  const [vehicleError, setVehicleError] = useState("");
  useEffect(() => {
    void (async () => {
      const [v, m, b] = await Promise.all([
        api<{ vehicles: VehicleRef[] }>("/api/vehicles"),
        api<{ mechanics: Ref[] }>("/api/mechanics"),
        api<{ bays: Ref[] }>("/api/bays"),
      ]);
      setVehicles(v.vehicles);
      setMechanics(m.mechanics);
      setBays(b.bays);
    })().catch((e: Error) => setError(e.message));
  }, []);
  async function submit() {
    if (!vehicleId) {
      setVehicleError(t(locale, "chooseVehicle"));
      return;
    }
    try {
      const data = await post<{ order: Order }>("/api/orders", {
        vehicleId,
        mechanicId: mechanicId || null,
        bayId: bayId || null,
        complaint,
        km: Number(km) || 0,
        promisedAt: promisedAt ? new Date(promisedAt).toISOString() : "",
        scheduledAt: "",
      });
      onCreated(data.order);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <Modal title={t(locale, "newOrder")} onClose={onClose}>
      {error && <div className="error-box">{error}</div>}
      <div className="form-grid">
        <div className="full">
          <Field label={t(locale, "vehicle")} error={vehicleError}>
            <Select
              ariaLabel={t(locale, "vehicle")}
              value={vehicleId}
              invalid={Boolean(vehicleError)}
              onChange={(v) => {
                setVehicleId(v);
                setVehicleError("");
              }}
              options={[
                { value: "", label: t(locale, "chooseVehicle") },
                ...vehicles.map((v) => ({
                  value: v.id,
                  label: `${plateFmt(v.plate)} · ${v.brand} ${v.model} · ${v.customerName}`,
                })),
              ]}
            />
          </Field>
        </div>
        <Field label={t(locale, "mechanic")}>
          <Select
            ariaLabel={t(locale, "mechanic")}
            value={mechanicId}
            onChange={setMechanicId}
            options={[
              { value: "", label: t(locale, "none") },
              ...mechanics.map((m) => ({ value: m.id, label: m.name })),
            ]}
          />
        </Field>
        <Field label={t(locale, "bay")}>
          <Select
            ariaLabel={t(locale, "bay")}
            value={bayId}
            onChange={setBayId}
            options={[
              { value: "", label: t(locale, "none") },
              ...bays.map((b) => ({ value: b.id, label: b.name })),
            ]}
          />
        </Field>
        <Field label={t(locale, "km")}>
          <input
            inputMode="numeric"
            value={km}
            onChange={(e) => setKm(e.target.value)}
          />
        </Field>
        <DateTimeField
          label={t(locale, "promised")}
          value={promisedAt}
          onChange={setPromisedAt}
          locale={locale}
        />
        <div className="full">
          <Field label={t(locale, "complaint")}>
            <textarea
              value={complaint}
              onChange={(e) => setComplaint(e.target.value)}
            />
          </Field>
        </div>
      </div>
      <div className="modal-foot">
        <button type="button" className="btn" onClick={onClose}>
          {t(locale, "cancel")}
        </button>
        <SubmitButton onSubmit={submit}>
          {t(locale, "createOrder")}
        </SubmitButton>
      </div>
    </Modal>
  );
}
