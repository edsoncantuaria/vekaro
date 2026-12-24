import { useState } from "react";
import { errorText, plateFmt, post, type Locale, type Order } from "./api";
import { t } from "./i18n";
import {
  DateTimeField,
  Field,
  Modal,
  Select,
  SubmitButton,
} from "./components";
import { MaskedInput } from "./masked-input";
import { maskThousands, toInteger } from "./masks";
import { isoFromInput } from "./dates";
import { LoadError, PhoneLink, SelectHint } from "./parts-ui";
import { useToast } from "./feedback";
import { useList, type Vehicle } from "./shop-shared";
import { ShopRefFields } from "./shop-ref-fields";
import { VehicleModal } from "./vehicle-modal";

export function NewOrderModal({
  locale,
  onClose,
  onCreated,
  initialVehicleId = "",
}: {
  locale: Locale;
  onClose: () => void;
  onCreated: (o: Order) => void;
  initialVehicleId?: string;
}) {
  const toast = useToast();
  const vehicles = useList<Vehicle>("/api/vehicles?options=1", "vehicles");
  const [addingVehicle, setAddingVehicle] = useState(false);
  const [vehicleId, setVehicleId] = useState(initialVehicleId);
  const [mechanicId, setMechanicId] = useState("");
  const [bayId, setBayId] = useState("");
  const [complaint, setComplaint] = useState("");
  /** `null` enquanto ninguém digitou: vale a última quilometragem do veículo. */
  const [typedKm, setTypedKm] = useState<string | null>(null);
  const [promisedAt, setPromisedAt] = useState("");
  const [error, setError] = useState("");
  const [vehicleError, setVehicleError] = useState("");
  const vehicle = vehicles.rows.find((v) => v.id === vehicleId);
  const km = typedKm ?? (vehicle?.km ? maskThousands(String(vehicle.km)) : "");
  const lowerKm = vehicle && km !== "" && toInteger(km) < vehicle.km;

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
        km: toInteger(km),
        promisedAt: isoFromInput(promisedAt),
        scheduledAt: "",
      });
      toast.success(t(locale, "orderCreated"));
      onCreated(data.order);
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <>
      <Modal title={t(locale, "newOrder")} onClose={onClose}>
        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}
        {vehicles.error && (
          <LoadError
            message={vehicles.error}
            onRetry={() => void vehicles.load()}
          />
        )}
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
                onAction={() => setAddingVehicle(true)}
              />
            )}
            {vehicle && (
              <p className="field-hint">
                {t(locale, "owner")}: {vehicle.customerName} ·{" "}
                <PhoneLink phone={vehicle.customerPhone} />
              </p>
            )}
          </div>
          <ShopRefFields
            locale={locale}
            mechanicId={mechanicId}
            bayId={bayId}
            onMechanic={setMechanicId}
            onBay={setBayId}
          />
          <div>
            <Field label={t(locale, "km")}>
              <MaskedInput
                inputMode="numeric"
                value={km}
                mask={maskThousands}
                onChange={setTypedKm}
              />
            </Field>
            {lowerKm && (
              <p className="field-hint warn">{t(locale, "lowerKm")}</p>
            )}
          </div>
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
                maxLength={1000}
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
      {addingVehicle && (
        <VehicleModal
          locale={locale}
          vehicle={null}
          onClose={() => setAddingVehicle(false)}
          onDone={(id) => {
            setAddingVehicle(false);
            setVehicleId(id);
            setVehicleError("");
            void vehicles.load();
          }}
        />
      )}
    </>
  );
}
