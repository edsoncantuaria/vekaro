import { useEffect, useState } from "react";
import { errorText, plateFmt, post, put, type Locale, type Order } from "./api";
import { t } from "./i18n";
import {
  DateTimeField,
  Field,
  Modal,
  Select,
  SubmitButton,
} from "./components";
import { useList, type Vehicle } from "./shop-shared";
import { isoFromInput, localInput } from "./dates";
import { LoadError, SelectHint } from "./parts-ui";
import { ShopRefFields } from "./shop-ref-fields";
import { VehicleModal } from "./vehicle-modal";
import { NewOrderModal } from "./new-order-modal";

export interface Appointment {
  id: string;
  vehicleId: string;
  mechanicId: string | null;
  bayId: string | null;
  orderId: string | null;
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

const HOUR = 3600 * 1000;

function initialSlot(appointment: Appointment | null) {
  if (appointment)
    return {
      startsAt: localInput(new Date(appointment.startsAt)),
      endsAt: localInput(new Date(appointment.endsAt)),
    };
  const start = new Date();
  start.setHours(9, 0, 0, 0);
  return {
    startsAt: localInput(start),
    endsAt: localInput(new Date(start.getTime() + HOUR)),
  };
}

export function AppointmentModal({
  locale,
  appointment,
  onClose,
  onDone,
}: {
  locale: Locale;
  appointment: Appointment | null;
  onClose: () => void;
  onDone: (startsAt: string) => void;
}) {
  const vehicles = useList<Vehicle>("/api/vehicles?options=1", "vehicles");
  const [adding, setAdding] = useState<"" | "vehicle" | "order">("");
  const [vehicleId, setVehicleId] = useState(appointment?.vehicleId ?? "");
  const [orderId, setOrderId] = useState(appointment?.orderId ?? "");
  const [mechanicId, setMechanicId] = useState(appointment?.mechanicId ?? "");
  const [bayId, setBayId] = useState(appointment?.bayId ?? "");
  const [service, setService] = useState(appointment?.service ?? "");
  const [slot, setSlot] = useState(() => initialSlot(appointment));
  const [error, setError] = useState("");
  const vehicle = vehicles.rows.find((v) => v.id === vehicleId);
  const orders = useList<Order>(
    vehicle ? `/api/orders?q=${encodeURIComponent(vehicle.plate)}` : null,
    "orders",
  );
  useEffect(() => {
    if (!appointment && vehicles.rows.length === 1)
      setVehicleId((current) => current || vehicles.rows[0].id);
  }, [appointment, vehicles.rows]);
  // A ordem já ligada aparece mesmo depois de entregue ou cancelada.
  const openOrders = orders.rows.filter(
    (o) =>
      o.vehicleId === vehicleId &&
      (o.id === appointment?.orderId ||
        !["delivered", "cancelled"].includes(o.status)),
  );
  const badRange = slot.endsAt <= slot.startsAt;

  /** Mover o início leva o fim junto, mantendo a duração. */
  function moveStart(startsAt: string) {
    setSlot((current) => {
      const length =
        new Date(current.endsAt).getTime() -
        new Date(current.startsAt).getTime();
      const end = new Date(
        new Date(startsAt).getTime() + (length > 0 ? length : HOUR),
      );
      return startsAt
        ? { startsAt, endsAt: localInput(end) }
        : { ...current, startsAt };
    });
  }
  /** A ordem escolhida completa o que ainda está em branco. */
  function fillFrom(order: Order) {
    setOrderId(order.id);
    setMechanicId((current) => current || (order.mechanicId ?? ""));
    setBayId((current) => current || (order.bayId ?? ""));
    setService((current) => current || order.complaint.slice(0, 240));
  }
  function pickOrder(id: string) {
    const order = openOrders.find((o) => o.id === id);
    if (order) fillFrom(order);
    else setOrderId("");
  }
  async function submit() {
    if (!vehicleId) {
      setError(t(locale, "chooseVehicle"));
      return;
    }
    if (!slot.startsAt || !slot.endsAt || badRange) {
      setError(t(locale, "badRange"));
      return;
    }
    const data = {
      mechanicId: mechanicId || null,
      bayId: bayId || null,
      service,
      startsAt: isoFromInput(slot.startsAt),
      endsAt: isoFromInput(slot.endsAt),
    };
    try {
      if (appointment) await put(`/api/appointments/${appointment.id}`, data);
      else
        await post("/api/appointments", {
          ...data,
          vehicleId,
          orderId: orderId || null,
        });
      onDone(data.startsAt);
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <>
      <Modal
        title={t(locale, appointment ? "reschedule" : "newAppointment")}
        onClose={onClose}
      >
        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}
        {(vehicles.error || orders.error) && (
          <LoadError
            message={vehicles.error || orders.error}
            onRetry={() => {
              void vehicles.load();
              void orders.load();
            }}
          />
        )}
        <div className="form-grid">
          <div className="full">
            <Field label={t(locale, "vehicle")}>
              <Select
                ariaLabel={t(locale, "vehicle")}
                value={vehicleId}
                onChange={(v) => {
                  setVehicleId(v);
                  setOrderId("");
                }}
                disabled={!!appointment}
                options={[
                  { value: "", label: t(locale, "chooseVehicle") },
                  ...vehicles.rows.map((v) => ({
                    value: v.id,
                    label: `${plateFmt(v.plate)} · ${v.brand} ${v.model} · ${v.customerName}`,
                  })),
                ]}
              />
            </Field>
            {vehicles.empty && (
              <SelectHint
                text={t(locale, "noVehicleYet")}
                action={t(locale, "newVehicle")}
                onAction={() => setAdding("vehicle")}
              />
            )}
          </div>
          <div className="full">
            <Field label={t(locale, "order")}>
              <Select
                ariaLabel={t(locale, "order")}
                value={orderId}
                onChange={pickOrder}
                disabled={!!appointment || !vehicleId}
                options={[
                  { value: "", label: t(locale, "none") },
                  ...openOrders.map((o) => ({
                    value: o.id,
                    label: `#${o.number} · ${o.complaint || plateFmt(o.plate)}`,
                  })),
                ]}
              />
            </Field>
            {appointment ? (
              <SelectHint text={t(locale, "lockedOnReschedule")} />
            ) : !vehicleId ? (
              <SelectHint text={t(locale, "pickVehicleFirst")} />
            ) : (
              vehicle &&
              !orders.loading &&
              !orders.error &&
              openOrders.length === 0 && (
                <SelectHint
                  text={t(locale, "noOpenOrder")}
                  action={t(locale, "newOrder")}
                  onAction={() => setAdding("order")}
                />
              )
            )}
          </div>
          <ShopRefFields
            locale={locale}
            mechanicId={mechanicId}
            bayId={bayId}
            onMechanic={setMechanicId}
            onBay={setBayId}
            keepMechanicId={appointment?.mechanicId}
          />
          <DateTimeField
            label={t(locale, "starts")}
            value={slot.startsAt}
            onChange={moveStart}
            locale={locale}
          />
          <DateTimeField
            label={t(locale, "ends")}
            value={slot.endsAt}
            onChange={(endsAt) =>
              setSlot((current) => ({ ...current, endsAt }))
            }
            locale={locale}
          />
          {badRange && (
            <p className="field-hint warn full" role="alert">
              {t(locale, "badRange")}
            </p>
          )}
          <div className="full">
            <Field label={t(locale, "service")}>
              <input
                value={service}
                maxLength={240}
                onChange={(e) => setService(e.target.value)}
              />
            </Field>
          </div>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn" onClick={onClose}>
            {t(locale, "cancel")}
          </button>
          <SubmitButton onSubmit={submit}>
            {t(locale, appointment ? "save" : "book")}
          </SubmitButton>
        </div>
      </Modal>
      {adding === "vehicle" && (
        <VehicleModal
          locale={locale}
          vehicle={null}
          onClose={() => setAdding("")}
          onDone={(id) => {
            setAdding("");
            setVehicleId(id);
            setOrderId("");
            void vehicles.load();
          }}
        />
      )}
      {adding === "order" && (
        <NewOrderModal
          locale={locale}
          initialVehicleId={vehicleId}
          onClose={() => setAdding("")}
          onCreated={(order) => {
            setAdding("");
            setVehicleId(order.vehicleId);
            fillFrom(order);
            void vehicles.load();
            void orders.load();
          }}
        />
      )}
    </>
  );
}
