import type { Locale } from "./api";
import { t } from "./i18n";
import { DateTimeField, Field, Select } from "./components";
import type { Ref } from "./panels-orders";

export interface OrderFormState {
  mechanicId: string;
  bayId: string;
  complaint: string;
  diagnosis: string;
  km: string;
  discount: string;
  promisedAt: string;
}

export function OrderForm({
  form,
  setForm,
  mechanics,
  bays,
  locale,
  onSave,
}: {
  form: OrderFormState;
  setForm: (f: OrderFormState) => void;
  mechanics: Ref[];
  bays: Ref[];
  locale: Locale;
  onSave: () => void;
}) {
  return (
    <div>
      <h3>{t(locale, "inspector")}</h3>
      <div className="form-grid">
        <Field label={t(locale, "mechanic")}>
          <Select
            ariaLabel={t(locale, "mechanic")}
            value={form.mechanicId}
            onChange={(v) => setForm({ ...form, mechanicId: v })}
            options={[
              { value: "", label: t(locale, "none") },
              ...mechanics.map((m) => ({ value: m.id, label: m.name })),
            ]}
          />
        </Field>
        <Field label={t(locale, "bay")}>
          <Select
            ariaLabel={t(locale, "bay")}
            value={form.bayId}
            onChange={(v) => setForm({ ...form, bayId: v })}
            options={[
              { value: "", label: t(locale, "none") },
              ...bays.map((b) => ({ value: b.id, label: b.name })),
            ]}
          />
        </Field>
        <Field label={t(locale, "km")}>
          <input
            inputMode="numeric"
            value={form.km}
            onChange={(e) => setForm({ ...form, km: e.target.value })}
          />
        </Field>
        <Field label={`${t(locale, "discount")} (R$)`}>
          <input
            inputMode="decimal"
            value={form.discount}
            onChange={(e) => setForm({ ...form, discount: e.target.value })}
          />
        </Field>
        <div className="full">
          <DateTimeField
            label={t(locale, "promised")}
            value={form.promisedAt}
            onChange={(v) => setForm({ ...form, promisedAt: v })}
            locale={locale}
          />
        </div>
        <div className="full">
          <Field label={t(locale, "complaint")}>
            <textarea
              value={form.complaint}
              onChange={(e) => setForm({ ...form, complaint: e.target.value })}
            />
          </Field>
        </div>
        <div className="full">
          <Field label={t(locale, "diagnosis")}>
            <textarea
              value={form.diagnosis}
              onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
            />
          </Field>
        </div>
      </div>
      <button
        type="button"
        className="btn"
        style={{ marginTop: 12 }}
        onClick={onSave}
      >
        {t(locale, "saveOrder")}
      </button>
    </div>
  );
}
