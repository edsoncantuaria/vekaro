import { useEffect, useState } from "react";
import { del, errorText, post, put, type Locale } from "./api";
import { t } from "./i18n";
import {
  ConfirmDialog,
  Field,
  Modal,
  PhotoField,
  Select,
  SubmitButton,
} from "./components";
import { useList, type Customer, type Vehicle } from "./shop-shared";
import { MaskedInput } from "./masked-input";
import { maskInteger, maskPlate, maskThousands, toInteger } from "./masks";
import { LoadError, MoreFields, SelectHint } from "./parts-ui";
import { CustomerModal } from "./customer-modal";
import { useToast } from "./feedback";

const completePlate = /^[A-Z]{3}(-\d{4}|\d[A-Z]\d{2})$/;

export function VehicleModal({
  locale,
  vehicle,
  onClose,
  onDone,
}: {
  locale: Locale;
  vehicle: Vehicle | null;
  onClose: () => void;
  onDone: (id: string) => void;
}) {
  const toast = useToast();
  const customers = useList<Customer>("/api/customers?options=1", "customers");
  const [addingOwner, setAddingOwner] = useState(false);
  const [form, setForm] = useState({
    customerId: vehicle?.customerId ?? "",
    plate: maskPlate(vehicle?.plate ?? ""),
    brand: vehicle?.brand ?? "",
    model: vehicle?.model ?? "",
    year: vehicle?.year ? String(vehicle.year) : "",
    color: vehicle?.color ?? "",
    fuel: vehicle?.fuel ?? "",
    km: maskThousands(String(vehicle?.km || "")),
    notes: vehicle?.notes ?? "",
    photo: vehicle?.photo ?? "",
  });
  const [error, setError] = useState("");
  const [tried, setTried] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const set = (patch: Partial<typeof form>) =>
    setForm((current) => ({ ...current, ...patch }));
  // Só preenche sozinho quando não há dúvida sobre o dono.
  useEffect(() => {
    if (customers.rows.length !== 1) return;
    setForm((f) => ({
      ...f,
      customerId: f.customerId || customers.rows[0].id,
    }));
  }, [customers.rows]);
  const badPlate = !completePlate.test(form.plate);
  const noOwner = !form.customerId;
  async function submit() {
    setTried(true);
    if (badPlate || noOwner) return;
    const payload = {
      ...form,
      year: toInteger(form.year),
      km: toInteger(form.km),
    };
    try {
      let id = vehicle?.id ?? "";
      if (vehicle) await put(`/api/vehicles/${id}`, payload);
      else ({ id } = await post<{ id: string }>("/api/vehicles", payload));
      toast.success(t(locale, "saved"));
      onDone(id);
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function remove() {
    try {
      await del(`/api/vehicles/${vehicle?.id}`);
      toast.success(t(locale, "removed"));
      onDone("");
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <>
      <Modal
        title={vehicle ? t(locale, "edit") : t(locale, "newVehicle")}
        onClose={onClose}
      >
        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}
        {customers.error && (
          <LoadError
            message={customers.error}
            onRetry={() => void customers.load()}
          />
        )}
        <div className="form-grid">
          <div className="full">
            <Field
              label={t(locale, "owner")}
              error={tried && noOwner ? t(locale, "chooseOwner") : ""}
            >
              <Select
                ariaLabel={t(locale, "owner")}
                value={form.customerId}
                invalid={tried && noOwner}
                onChange={(customerId) => set({ customerId })}
                options={[
                  { value: "", label: t(locale, "chooseOwner") },
                  ...customers.rows.map((c) => ({
                    value: c.id,
                    label: c.name,
                  })),
                ]}
              />
            </Field>
            {customers.empty && (
              <SelectHint
                text={t(locale, "noCustomerYet")}
                action={t(locale, "newCustomer")}
                onAction={() => setAddingOwner(true)}
              />
            )}
          </div>
          <Field
            label={t(locale, "plate")}
            error={tried && badPlate ? t(locale, "badPlate") : ""}
          >
            <MaskedInput
              value={form.plate}
              mask={maskPlate}
              placeholder="ABC1D23"
              autoCapitalize="characters"
              aria-invalid={(tried && badPlate) || undefined}
              onChange={(plate) => set({ plate })}
            />
          </Field>
          <Field label={t(locale, "km")}>
            <MaskedInput
              inputMode="numeric"
              value={form.km}
              mask={maskThousands}
              onChange={(km) => set({ km })}
            />
          </Field>
          <Field label={t(locale, "brand")}>
            <input
              value={form.brand}
              maxLength={80}
              onChange={(e) => set({ brand: e.target.value })}
            />
          </Field>
          <Field label={t(locale, "model")}>
            <input
              value={form.model}
              maxLength={120}
              onChange={(e) => set({ model: e.target.value })}
            />
          </Field>
          <div className="full">
            <PhotoField
              label={t(locale, "photo")}
              value={form.photo}
              onChange={(photo) => set({ photo })}
              locale={locale}
            />
          </div>
          <MoreFields
            initiallyOpen={Boolean(
              vehicle?.year ||
              vehicle?.color ||
              vehicle?.fuel ||
              vehicle?.notes,
            )}
          >
            <Field label={t(locale, "year")}>
              <MaskedInput
                inputMode="numeric"
                value={form.year}
                mask={maskInteger(4)}
                onChange={(year) => set({ year })}
              />
            </Field>
            <Field label={t(locale, "color")}>
              <input
                value={form.color}
                maxLength={60}
                onChange={(e) => set({ color: e.target.value })}
              />
            </Field>
            <Field label={t(locale, "fuel")}>
              <input
                value={form.fuel}
                maxLength={60}
                onChange={(e) => set({ fuel: e.target.value })}
              />
            </Field>
            <div className="full">
              <Field label={t(locale, "notes")}>
                <textarea
                  value={form.notes}
                  maxLength={500}
                  onChange={(e) => set({ notes: e.target.value })}
                />
              </Field>
            </div>
          </MoreFields>
        </div>
        <div className="modal-foot">
          {vehicle && (
            <button
              type="button"
              className="btn ghost danger foot-start"
              onClick={() => setDeleting(true)}
            >
              {t(locale, "deleteWord")}
            </button>
          )}
          <button type="button" className="btn" onClick={onClose}>
            {t(locale, "cancel")}
          </button>
          <SubmitButton onSubmit={submit}>{t(locale, "save")}</SubmitButton>
        </div>
        {deleting && (
          <ConfirmDialog
            title={t(locale, "deleteWord")}
            text={`${form.plate} — ${t(locale, "confirmDelete")}`}
            confirmLabel={t(locale, "deleteWord")}
            onClose={() => setDeleting(false)}
            onConfirm={remove}
          />
        )}
      </Modal>
      {addingOwner && (
        <CustomerModal
          locale={locale}
          customer={null}
          onClose={() => setAddingOwner(false)}
          onDone={(customerId) => {
            setAddingOwner(false);
            set({ customerId });
            void customers.load();
          }}
        />
      )}
    </>
  );
}
