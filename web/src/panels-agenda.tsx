import { useState } from "react";
import { del, errorText, plateFmt, post, type Locale } from "./api";
import { t } from "./i18n";
import { ConfirmDialog, DateTimeField, Menu, Select } from "./components";
import { mechanicLabel, useList, type Bay, type Mechanic } from "./shop-shared";
import { BayModal, MechanicModal } from "./team-modals";
import { AppointmentModal, type Appointment } from "./appointment-modal";
import { dayKey, localInput, timeFmt } from "./dates";
import { LoadError } from "./parts-ui";
import { useToast } from "./feedback";

const WINDOW_DAYS = 14;

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());
const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

export function AgendaPanel({ locale }: { locale: Locale }) {
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const [adding, setAdding] = useState<"" | "mechanic" | "bay">("");
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  /** Única fonte do período: as setas, "Hoje" e o calendário mexem só aqui. */
  const [from, setFrom] = useState(() => startOfDay(new Date()));
  const [bayId, setBayId] = useState("");
  const [mechanicId, setMechanicId] = useState("");
  const to = addDays(from, WINDOW_DAYS);
  const { rows, error, loading, load } = useList<Appointment>(
    `/api/appointments?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`,
    "appointments",
  );
  const mechanics = useList<Mechanic>("/api/mechanics", "mechanics");
  const bays = useList<Bay>("/api/bays", "bays");
  const visible = rows.filter(
    (a) =>
      (!bayId || a.bayId === bayId) &&
      (!mechanicId || a.mechanicId === mechanicId),
  );
  const byDay = new Map<string, Appointment[]>();
  for (const a of visible) {
    const day = dayKey(a.startsAt);
    byDay.set(day, [...(byDay.get(day) ?? []), a]);
  }
  const shortDate = (date: Date) =>
    date.toLocaleDateString(locale, { day: "2-digit", month: "short" });

  async function change(run: () => Promise<unknown>, done: string) {
    try {
      await run();
      toast.success(done);
    } catch (e) {
      toast.error(errorText(e));
    }
    await load();
  }
  /** O modal pode ter cadastrado mecânico ou box: os filtros acompanham. */
  function closeModal() {
    setCreating(false);
    setEditing(null);
    void mechanics.load();
    void bays.load();
  }
  /** Depois de salvar, a agenda mostra o dia do agendamento. */
  function showDay(startsAt: string) {
    const day = startOfDay(new Date(startsAt));
    if (day < from || day >= to) setFrom(day);
    else void load();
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
      <div className="toolbar agenda-toolbar">
        <button
          type="button"
          className="btn"
          aria-label={t(locale, "prevPeriod")}
          onClick={() => setFrom(addDays(from, -WINDOW_DAYS))}
        >
          ‹
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => setFrom(startOfDay(new Date()))}
        >
          {t(locale, "today")}
        </button>
        <button
          type="button"
          className="btn"
          aria-label={t(locale, "nextPeriod")}
          onClick={() => setFrom(addDays(from, WINDOW_DAYS))}
        >
          ›
        </button>
        <span className="range-label" aria-live="polite">
          {shortDate(from)} – {shortDate(addDays(to, -1))}
        </span>
        <span className="spacer" />
        <div className="toolbar-date">
          <DateTimeField
            label={t(locale, "goToDate")}
            value={localInput(from)}
            onChange={(value) => setFrom(startOfDay(new Date(value)))}
            locale={locale}
            dateOnly
          />
        </div>
        <Select
          ariaLabel={t(locale, "filterBay")}
          value={bayId}
          onChange={setBayId}
          options={[
            { value: "", label: t(locale, "allBays") },
            ...bays.rows.map((b) => ({ value: b.id, label: b.name })),
          ]}
          action={
            bays.empty
              ? {
                  note: t(locale, "noBayYet"),
                  label: t(locale, "newBay"),
                  onSelect: () => setAdding("bay"),
                }
              : undefined
          }
        />
        <Select
          ariaLabel={t(locale, "filterMechanic")}
          value={mechanicId}
          onChange={setMechanicId}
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
                  onSelect: () => setAdding("mechanic"),
                }
              : undefined
          }
        />
      </div>
      {error && <LoadError message={error} onRetry={() => void load()} />}
      {loading ? (
        <div className="panel empty-state">{t(locale, "loading")}</div>
      ) : visible.length === 0 ? (
        <div className="panel empty-state">
          <p>{t(locale, error ? "loadFailed" : "noAppointments")}</p>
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
              {new Date(`${day}T12:00:00`).toLocaleDateString(locale, {
                weekday: "long",
                day: "2-digit",
                month: "long",
              })}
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
                        {timeFmt(a.startsAt, locale)}–
                        {timeFmt(a.endsAt, locale)}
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
                        {a.status === "done" ? (
                          <span className="chip st-delivered">
                            <span className="dot" aria-hidden="true" />
                            {t(locale, "done")}
                          </span>
                        ) : (
                          <Menu
                            ariaLabel={t(locale, "moreActions")}
                            items={[
                              {
                                label: t(locale, "reschedule"),
                                onSelect: () => setEditing(a),
                              },
                              {
                                label: t(locale, "markDone"),
                                onSelect: () =>
                                  void change(
                                    () =>
                                      post(
                                        `/api/appointments/${a.id}/done`,
                                        {},
                                      ),
                                    t(locale, "saved"),
                                  ),
                              },
                              {
                                label: t(locale, "cancelAppointment"),
                                danger: true,
                                onSelect: () => setCancelling(a),
                              },
                            ]}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}
      {(creating || editing) && (
        <AppointmentModal
          locale={locale}
          appointment={editing}
          onClose={closeModal}
          onDone={(startsAt) => {
            closeModal();
            toast.success(t(locale, "appointmentSaved"));
            showDay(startsAt);
          }}
        />
      )}
      {adding === "mechanic" && (
        <MechanicModal
          locale={locale}
          mechanic={null}
          onClose={() => setAdding("")}
          onDone={() => {
            setAdding("");
            void mechanics.load();
          }}
        />
      )}
      {adding === "bay" && (
        <BayModal
          locale={locale}
          bay={null}
          onClose={() => setAdding("")}
          onDone={() => {
            setAdding("");
            void bays.load();
          }}
        />
      )}
      {cancelling && (
        <ConfirmDialog
          title={t(locale, "cancelAppointment")}
          text={`${plateFmt(cancelling.plate)} · ${timeFmt(cancelling.startsAt, locale)} — ${t(locale, "confirmCancelAppointment")}`}
          confirmLabel={t(locale, "cancelAppointment")}
          onClose={() => setCancelling(null)}
          onConfirm={() =>
            change(
              () => del(`/api/appointments/${cancelling.id}`),
              t(locale, "appointmentCancelled"),
            )
          }
        />
      )}
    </>
  );
}
