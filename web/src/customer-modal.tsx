import { useState } from "react";
import { del, errorText, post, put, type Locale } from "./api";
import { t } from "./i18n";
import {
  ConfirmDialog,
  Field,
  Modal,
  PhotoField,
  SubmitButton,
} from "./components";
import type { Customer } from "./shop-shared";
import { MaskedInput } from "./masked-input";
import { maskDocument, maskPhone } from "./masks";
import { MoreFields } from "./parts-ui";
import { useToast } from "./feedback";
import { isAcceptableDocument } from "../../src/br";

export function CustomerModal({
  locale,
  customer,
  onClose,
  onDone,
}: {
  locale: Locale;
  customer: Customer | null;
  onClose: () => void;
  onDone: (id: string) => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState({
    name: customer?.name ?? "",
    document: maskDocument(customer?.document ?? ""),
    phone: maskPhone(customer?.phone ?? ""),
    email: customer?.email ?? "",
    address: customer?.address ?? "",
    notes: customer?.notes ?? "",
    photo: customer?.photo ?? "",
  });
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [left, setLeft] = useState(false);
  const set = (patch: Partial<typeof form>) =>
    setForm((current) => ({ ...current, ...patch }));
  const badDocument = !isAcceptableDocument(form.document, customer?.document);
  async function submit() {
    if (badDocument) {
      setLeft(true);
      return;
    }
    try {
      let id = customer?.id ?? "";
      if (customer) await put(`/api/customers/${id}`, form);
      else ({ id } = await post<{ id: string }>("/api/customers", form));
      toast.success(t(locale, "saved"));
      onDone(id);
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function remove() {
    try {
      await del(`/api/customers/${customer?.id}`);
      toast.success(t(locale, "removed"));
      onDone("");
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <Modal
      title={customer ? t(locale, "edit") : t(locale, "newCustomer")}
      onClose={onClose}
    >
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      <div className="form-grid">
        <div className="full">
          <Field label={t(locale, "name")}>
            <input
              value={form.name}
              maxLength={160}
              autoComplete="off"
              onChange={(e) => set({ name: e.target.value })}
            />
          </Field>
        </div>
        <Field label={t(locale, "phone")}>
          <MaskedInput
            type="tel"
            inputMode="tel"
            value={form.phone}
            mask={maskPhone}
            placeholder="(11) 98765-4321"
            onChange={(phone) => set({ phone })}
          />
        </Field>
        <div onBlur={() => setLeft(true)}>
          <Field
            label={t(locale, "document")}
            error={left && badDocument ? t(locale, "badDocument") : ""}
          >
            <MaskedInput
              value={form.document}
              mask={maskDocument}
              aria-invalid={(left && badDocument) || undefined}
              onChange={(document) => set({ document })}
            />
          </Field>
        </div>
        <div className="full">
          <Field label={t(locale, "email")}>
            <input
              type="email"
              value={form.email}
              maxLength={200}
              onChange={(e) => set({ email: e.target.value })}
            />
          </Field>
        </div>
        <MoreFields
          initiallyOpen={Boolean(
            customer?.address || customer?.notes || customer?.photo,
          )}
        >
          <div className="full">
            <Field label={t(locale, "address")}>
              <input
                value={form.address}
                maxLength={240}
                onChange={(e) => set({ address: e.target.value })}
              />
            </Field>
          </div>
          <div className="full">
            <PhotoField
              label={t(locale, "photo")}
              value={form.photo}
              onChange={(photo) => set({ photo })}
              locale={locale}
            />
          </div>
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
        {customer && (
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
          text={`${customer?.name} — ${t(locale, "confirmDelete")}`}
          confirmLabel={t(locale, "deleteWord")}
          onClose={() => setDeleting(false)}
          onConfirm={remove}
        />
      )}
    </Modal>
  );
}
