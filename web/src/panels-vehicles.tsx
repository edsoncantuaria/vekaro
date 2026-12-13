import { useEffect, useState } from "react";
import { api, dateFmt, money, plateFmt, post, put, type Locale } from "./api";
import { t } from "./i18n";
import {
  Field,
  Modal,
  PhotoField,
  Select,
  StatusChip,
  Thumb,
} from "./components";
import { useList, type Customer, type Vehicle } from "./shop-shared";

export function VehiclesPanel({ locale }: { locale: Locale }) {
  const [q, setQ] = useState("");
  const { rows, error, load } = useList<Vehicle>(
    `/api/vehicles?q=${encodeURIComponent(q)}`,
    "vehicles",
  );
  const [editing, setEditing] = useState<Vehicle | "new" | null>(null);
  const [historyId, setHistoryId] = useState("");
  return (
    <>
      <div className="main-head">
        <h1>{t(locale, "vehicles")}</h1>
        <span className="spacer" />
        <button
          type="button"
          className="btn primary"
          onClick={() => setEditing("new")}
        >
          {t(locale, "newVehicle")}
        </button>
      </div>
      {error && <div className="error-box">{error}</div>}
      <div className="toolbar">
        <input
          className="search"
          value={q}
          placeholder={t(locale, "search")}
          aria-label={t(locale, "search")}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <div className="panel table-wrap">
        {rows.length === 0 ? (
          <div className="empty-state">
            <p>{t(locale, "empty")}</p>
            <button
              type="button"
              className="btn primary"
              onClick={() => setEditing("new")}
            >
              {t(locale, "newVehicle")}
            </button>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t(locale, "plate")}</th>
                <th>{t(locale, "vehicle")}</th>
                <th>{t(locale, "owner")}</th>
                <th className="num">{t(locale, "km")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => (
                <tr key={v.id}>
                  <td>
                    <span className="with-thumb">
                      <Thumb src={v.photo} alt={plateFmt(v.plate)} />
                      <span className="strong">{plateFmt(v.plate)}</span>
                    </span>
                  </td>
                  <td>
                    {v.brand} {v.model}
                    {v.year ? ` · ${v.year}` : ""}
                    {v.color ? ` · ${v.color}` : ""}
                  </td>
                  <td>{v.customerName}</td>
                  <td className="num">{v.km.toLocaleString(locale)}</td>
                  <td className="num">
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => setHistoryId(v.id)}
                    >
                      {t(locale, "history")}
                    </button>{" "}
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => setEditing(v)}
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
        <VehicleModal
          locale={locale}
          vehicle={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            void load();
          }}
        />
      )}
      {historyId && (
        <HistoryModal
          locale={locale}
          vehicleId={historyId}
          onClose={() => setHistoryId("")}
        />
      )}
    </>
  );
}

function VehicleModal({
  locale,
  vehicle,
  onClose,
  onDone,
}: {
  locale: Locale;
  vehicle: Vehicle | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [form, setForm] = useState({
    customerId: vehicle?.customerId ?? "",
    plate: vehicle ? plateFmt(vehicle.plate) : "",
    brand: vehicle?.brand ?? "",
    model: vehicle?.model ?? "",
    year: vehicle?.year ? String(vehicle.year) : "",
    color: vehicle?.color ?? "",
    fuel: vehicle?.fuel ?? "",
    km: vehicle?.km ? String(vehicle.km) : "",
    notes: vehicle?.notes ?? "",
    photo: vehicle?.photo ?? "",
  });
  const [error, setError] = useState("");
  const set = (k: string, v: string) => setForm({ ...form, [k]: v });
  useEffect(() => {
    void api<{ customers: Customer[] }>("/api/customers")
      .then((d) => {
        setCustomers(d.customers);
        if (!form.customerId && d.customers[0])
          setForm((f) => ({ ...f, customerId: d.customers[0].id }));
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  async function submit() {
    const payload = {
      ...form,
      year: Number(form.year) || 0,
      km: Number(form.km) || 0,
    };
    try {
      if (vehicle) await put(`/api/vehicles/${vehicle.id}`, payload);
      else await post("/api/vehicles", payload);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <Modal
      title={vehicle ? t(locale, "edit") : t(locale, "newVehicle")}
      onClose={onClose}
    >
      {error && <div className="error-box">{error}</div>}
      <div className="form-grid">
        <div className="full">
          <Field label={t(locale, "owner")}>
            <Select
              ariaLabel={t(locale, "owner")}
              value={form.customerId}
              onChange={(v) => set("customerId", v)}
              options={customers.map((c) => ({ value: c.id, label: c.name }))}
            />
          </Field>
        </div>
        <Field label={t(locale, "plate")}>
          <input
            value={form.plate}
            placeholder="ABC1D23"
            onChange={(e) => set("plate", e.target.value.toUpperCase())}
          />
        </Field>
        <Field label={t(locale, "km")}>
          <input
            inputMode="numeric"
            value={form.km}
            onChange={(e) => set("km", e.target.value)}
          />
        </Field>
        <Field label={t(locale, "brand")}>
          <input
            value={form.brand}
            onChange={(e) => set("brand", e.target.value)}
          />
        </Field>
        <Field label={t(locale, "model")}>
          <input
            value={form.model}
            onChange={(e) => set("model", e.target.value)}
          />
        </Field>
        <Field label={t(locale, "year")}>
          <input
            inputMode="numeric"
            value={form.year}
            onChange={(e) => set("year", e.target.value)}
          />
        </Field>
        <Field label={t(locale, "color")}>
          <input
            value={form.color}
            onChange={(e) => set("color", e.target.value)}
          />
        </Field>
        <Field label={t(locale, "fuel")}>
          <input
            value={form.fuel}
            onChange={(e) => set("fuel", e.target.value)}
          />
        </Field>
        <div className="full">
          <PhotoField
            label={t(locale, "photo")}
            value={form.photo}
            onChange={(v) => set("photo", v)}
            locale={locale}
          />
        </div>
        <div className="full">
          <Field label={t(locale, "notes")}>
            <textarea
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
            />
          </Field>
        </div>
      </div>
      <div className="modal-foot">
        <button type="button" className="btn" onClick={onClose}>
          {t(locale, "cancel")}
        </button>
        <button
          type="button"
          className="btn primary"
          onClick={() => void submit()}
        >
          {t(locale, "save")}
        </button>
      </div>
    </Modal>
  );
}

interface HistoryOrder {
  id: string;
  number: number;
  status: string;
  complaint: string;
  km: number;
  discountCents: number;
  createdAt: string;
  subtotalCents: number;
  paidCents: number;
}
function HistoryModal({
  locale,
  vehicleId,
  onClose,
}: {
  locale: Locale;
  vehicleId: string;
  onClose: () => void;
}) {
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [orders, setOrders] = useState<HistoryOrder[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    void api<{ vehicle: Vehicle; orders: HistoryOrder[] }>(
      `/api/vehicles/${vehicleId}/history`,
    )
      .then((d) => {
        setVehicle(d.vehicle);
        setOrders(d.orders);
      })
      .catch((e: Error) => setError(e.message));
  }, [vehicleId]);
  return (
    <Modal title={t(locale, "history")} onClose={onClose} wide>
      {error && <div className="error-box">{error}</div>}
      {vehicle && (
        <>
          <div className="with-thumb" style={{ marginBottom: 12 }}>
            <Thumb src={vehicle.photo} alt={plateFmt(vehicle.plate)} />
            <div>
              <strong>
                {plateFmt(vehicle.plate)} · {vehicle.brand} {vehicle.model}
              </strong>
              <div className="muted">
                {vehicle.customerName} · {vehicle.km.toLocaleString(locale)} km
              </div>
            </div>
          </div>
          {orders.length === 0 ? (
            <div className="empty-state">{t(locale, "empty")}</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>{t(locale, "order")}</th>
                  <th>{t(locale, "date")}</th>
                  <th>{t(locale, "status")}</th>
                  <th>{t(locale, "complaint")}</th>
                  <th className="num">{t(locale, "total")}</th>
                  <th className="num">{t(locale, "paid")}</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="strong">#{o.number}</td>
                    <td>{dateFmt(o.createdAt, locale)}</td>
                    <td>
                      <StatusChip status={o.status} locale={locale} />
                    </td>
                    <td>{o.complaint || "—"}</td>
                    <td className="num">
                      {money(o.subtotalCents - o.discountCents, locale)}
                    </td>
                    <td className="num">{money(o.paidCents, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
      <div className="modal-foot">
        <button type="button" className="btn primary" onClick={onClose}>
          {t(locale, "close")}
        </button>
      </div>
    </Modal>
  );
}
