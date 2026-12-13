import { useEffect, useState } from "react";
import { api, dateFmt, del, plateFmt, post, type Locale } from "./api";
import { t } from "./i18n";
import { DateTimeField, Field, Menu, Modal, Select } from "./components";
import { useList, type Bay, type Mechanic, type Vehicle } from "./shop-shared";

interface Appointment {
  id: string;
  plate: string;
  brand: string;
  model: string;
  customerName: string;
  mechanicName: string | null;
  bayName: string | null;
  service: string;
  startsAt: string;
  endsAt: string;
  status: string;
}
export function AgendaPanel({ locale }: { locale: Locale }) {
  const [creating, setCreating] = useState(false);
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  const to = new Date(from.getTime() + 14 * 24 * 3600 * 1000);
  const { rows, error, load } = useList<Appointment>(
    `/api/appointments?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`,
    "appointments",
  );
  const byDay = new Map<string, Appointment[]>();
  for (const a of rows) {
    const day = a.startsAt.slice(0, 10);
    byDay.set(day, [...(byDay.get(day) ?? []), a]);
  }
  return (
    <>
      <div className="main-head">
        <h1>{t(locale, "agenda")}</h1>
        <span className="spacer" />
        <button
          type="button"
          className="btn primary"
          onClick={() => setCreating(true)}
        >
          {t(locale, "newAppointment")}
        </button>
      </div>
      {error && <div className="error-box">{error}</div>}
      {rows.length === 0 ? (
        <div className="panel empty-state">
          <p>{t(locale, "empty")}</p>
          <button
            type="button"
            className="btn primary"
            onClick={() => setCreating(true)}
          >
            {t(locale, "newAppointment")}
          </button>
        </div>
      ) : (
        [...byDay.entries()].map(([day, items]) => (
          <div className="agenda-day" key={day}>
            <h3>
              {new Date(`${day}T12:00:00`).toLocaleDateString(
                locale === "pt-BR" ? "pt-BR" : locale,
                { weekday: "long", day: "2-digit", month: "long" },
              )}
            </h3>
            <div className="panel table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{t(locale, "time")}</th>
                    <th>{t(locale, "vehicle")}</th>
                    <th>{t(locale, "service")}</th>
                    <th>{t(locale, "bay")}</th>
                    <th>{t(locale, "mechanic")}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {items.map((a) => (
                    <tr key={a.id}>
                      <td className="strong">
                        {dateFmt(a.startsAt, locale).slice(-5)}–
                        {dateFmt(a.endsAt, locale).slice(-5)}
                      </td>
                      <td>
                        <span className="strong">{plateFmt(a.plate)}</span>{" "}
                        <span className="cell-sub">
                          {a.brand} {a.model} · {a.customerName}
                        </span>
                      </td>
                      <td>{a.service || "—"}</td>
                      <td>{a.bayName ?? "—"}</td>
                      <td>{a.mechanicName ?? "—"}</td>
                      <td className="num">
                        <Menu
                          ariaLabel={t(locale, "moreActions")}
                          items={[
                            {
                              label: t(locale, "cancelAppointment"),
                              danger: true,
                              onSelect: () =>
                                void del(`/api/appointments/${a.id}`).then(() =>
                                  load(),
                                ),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}
      {creating && (
        <AppointmentModal
          locale={locale}
          onClose={() => setCreating(false)}
          onDone={() => {
            setCreating(false);
            void load();
          }}
        />
      )}
    </>
  );
}

function AppointmentModal({
  locale,
  onClose,
  onDone,
}: {
  locale: Locale;
  onClose: () => void;
  onDone: () => void;
}) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [mechanics, setMechanics] = useState<Mechanic[]>([]);
  const [bays, setBays] = useState<Bay[]>([]);
  const [vehicleId, setVehicleId] = useState("");
  const [mechanicId, setMechanicId] = useState("");
  const [bayId, setBayId] = useState("");
  const [service, setService] = useState("");
  const today = new Date();
  today.setHours(9, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  const local = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const [startsAt, setStartsAt] = useState(local(today));
  const [endsAt, setEndsAt] = useState(
    local(new Date(today.getTime() + 3600 * 1000)),
  );
  const [error, setError] = useState("");
  useEffect(() => {
    void Promise.all([
      api<{ vehicles: Vehicle[] }>("/api/vehicles"),
      api<{ mechanics: Mechanic[] }>("/api/mechanics"),
      api<{ bays: Bay[] }>("/api/bays"),
    ])
      .then(([v, m, b]) => {
        setVehicles(v.vehicles);
        setMechanics(m.mechanics);
        setBays(b.bays);
        if (v.vehicles[0]) setVehicleId(v.vehicles[0].id);
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  async function submit() {
    try {
      await post("/api/appointments", {
        vehicleId,
        mechanicId: mechanicId || null,
        bayId: bayId || null,
        service,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
      });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <Modal title={t(locale, "newAppointment")} onClose={onClose}>
      {error && <div className="error-box">{error}</div>}
      <div className="form-grid">
        <div className="full">
          <Field label={t(locale, "vehicle")}>
            <Select
              ariaLabel={t(locale, "vehicle")}
              value={vehicleId}
              onChange={setVehicleId}
              options={vehicles.map((v) => ({
                value: v.id,
                label: `${plateFmt(v.plate)} · ${v.brand} ${v.model} · ${v.customerName}`,
              }))}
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
        <DateTimeField
          label={t(locale, "starts")}
          value={startsAt}
          onChange={setStartsAt}
          locale={locale}
        />
        <DateTimeField
          label={t(locale, "ends")}
          value={endsAt}
          onChange={setEndsAt}
          locale={locale}
        />
        <div className="full">
          <Field label={t(locale, "service")}>
            <input
              value={service}
              onChange={(e) => setService(e.target.value)}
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
          {t(locale, "book")}
        </button>
      </div>
    </Modal>
  );
}
