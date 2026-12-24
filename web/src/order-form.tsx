import { useState } from "react";
import {
  centsFromInput,
  errorText,
  inputFromCents,
  put,
  type Locale,
  type Order,
} from "./api";
import { t } from "./i18n";
import { DateTimeField, Field, Modal, SubmitButton } from "./components";
import { MaskedInput } from "./masked-input";
import { maskMoney, maskThousands, toInteger } from "./masks";
import { inputFromIso, isoFromInput } from "./dates";
import { ShopRefFields } from "./shop-ref-fields";

/** O formulário nasce da ordem atual a cada abertura: nada de valor velho salvo por cima. */
export function EditOrderModal({
  order,
  locale,
  onClose,
  onSaved,
}: {
  order: Order;
  locale: Locale;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState(() => ({
    mechanicId: order.mechanicId ?? "",
    bayId: order.bayId ?? "",
    complaint: order.complaint,
    diagnosis: order.diagnosis,
    km: maskThousands(String(order.km || "")),
    discount: order.discountCents ? inputFromCents(order.discountCents) : "",
    promisedAt: inputFromIso(order.promisedAt),
  }));
  const [error, setError] = useState("");
  const set = (patch: Partial<typeof form>) =>
    setForm((current) => ({ ...current, ...patch }));
  const discountTooHigh = centsFromInput(form.discount) > order.subtotalCents;

  async function submit() {
    try {
      await put(`/api/orders/${order.id}`, {
        mechanicId: form.mechanicId || null,
        bayId: form.bayId || null,
        complaint: form.complaint,
        diagnosis: form.diagnosis,
        km: toInteger(form.km),
        discountCents: centsFromInput(form.discount),
        promisedAt: isoFromInput(form.promisedAt),
        scheduledAt: order.scheduledAt,
      });
      onSaved();
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <Modal title={t(locale, "editOrder")} onClose={onClose}>
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      <div className="form-grid">
        <ShopRefFields
          locale={locale}
          mechanicId={form.mechanicId}
          bayId={form.bayId}
          onMechanic={(mechanicId) => set({ mechanicId })}
          onBay={(bayId) => set({ bayId })}
          keepMechanicId={order.mechanicId}
        />
        <Field label={t(locale, "km")}>
          <MaskedInput
            inputMode="numeric"
            value={form.km}
            mask={maskThousands}
            onChange={(km) => set({ km })}
          />
        </Field>
        <Field
          label={`${t(locale, "discount")} (R$)`}
          error={discountTooHigh ? t(locale, "discountTooHigh") : ""}
        >
          <MaskedInput
            inputMode="numeric"
            value={form.discount}
            mask={maskMoney}
            aria-invalid={discountTooHigh || undefined}
            onChange={(discount) => set({ discount })}
          />
        </Field>
        <div className="full">
          <DateTimeField
            label={t(locale, "promised")}
            value={form.promisedAt}
            onChange={(promisedAt) => set({ promisedAt })}
            locale={locale}
          />
        </div>
        <div className="full">
          <Field label={t(locale, "complaint")}>
            <textarea
              value={form.complaint}
              maxLength={1000}
              onChange={(e) => set({ complaint: e.target.value })}
            />
          </Field>
        </div>
        <div className="full">
          <Field label={t(locale, "diagnosis")}>
            <textarea
              value={form.diagnosis}
              maxLength={2000}
              onChange={(e) => set({ diagnosis: e.target.value })}
            />
          </Field>
        </div>
      </div>
      <div className="modal-foot">
        <button type="button" className="btn" onClick={onClose}>
          {t(locale, "cancel")}
        </button>
        <SubmitButton onSubmit={submit}>{t(locale, "saveOrder")}</SubmitButton>
      </div>
    </Modal>
  );
}
