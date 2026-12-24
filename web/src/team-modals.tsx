import { useState } from "react";
import { del, errorText, post, put, type Locale } from "./api";
import { t } from "./i18n";
import {
  Checkbox,
  ConfirmDialog,
  Field,
  Modal,
  PhotoField,
  SubmitButton,
} from "./components";
import type { Bay, Mechanic } from "./shop-shared";
import { MaskedInput } from "./masked-input";
import { maskPhone } from "./masks";
import { useToast } from "./feedback";

export function MechanicModal({
  locale,
  mechanic,
  onClose,
  onDone,
}: {
  locale: Locale;
  mechanic: Mechanic | null;
  onClose: () => void;
  onDone: (id: string) => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState({
    name: mechanic?.name ?? "",
    specialty: mechanic?.specialty ?? "",
    phone: maskPhone(mechanic?.phone ?? ""),
    photo: mechanic?.photo ?? "",
    active: mechanic ? mechanic.active === 1 : true,
  });
  const [error, setError] = useState("");
  async function submit() {
    try {
      let id = mechanic?.id ?? "";
      if (mechanic) await put(`/api/mechanics/${id}`, form);
      else ({ id } = await post<{ id: string }>("/api/mechanics", form));
      toast.success(t(locale, "saved"));
      onDone(id);
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <Modal
      title={mechanic ? t(locale, "edit") : t(locale, "newMechanic")}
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
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>
        </div>
        <Field label={t(locale, "specialty")}>
          <input
            value={form.specialty}
            onChange={(e) => setForm({ ...form, specialty: e.target.value })}
          />
        </Field>
        <Field label={t(locale, "phone")}>
          <MaskedInput
            type="tel"
            inputMode="tel"
            value={form.phone}
            mask={maskPhone}
            placeholder="(11) 98765-4321"
            onChange={(phone) => setForm((f) => ({ ...f, phone }))}
          />
        </Field>
        <div className="full">
          <PhotoField
            label={t(locale, "photo")}
            value={form.photo}
            onChange={(v) => setForm({ ...form, photo: v })}
            locale={locale}
          />
        </div>
        <Checkbox
          checked={form.active}
          onChange={(active) => setForm({ ...form, active })}
        >
          {t(locale, "active")}
        </Checkbox>
      </div>
      <div className="modal-foot">
        <button type="button" className="btn" onClick={onClose}>
          {t(locale, "cancel")}
        </button>
        <SubmitButton onSubmit={submit}>{t(locale, "save")}</SubmitButton>
      </div>
    </Modal>
  );
}
export function BayModal({
  locale,
  bay,
  onClose,
  onDone,
}: {
  locale: Locale;
  bay: Bay | null;
  onClose: () => void;
  onDone: (id: string) => void;
}) {
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState(bay?.name ?? "");
  const [kind, setKind] = useState(bay?.kind ?? "");
  const [error, setError] = useState("");
  async function submit() {
    try {
      let id = bay?.id ?? "";
      if (bay) await put(`/api/bays/${id}`, { name, kind });
      else ({ id } = await post<{ id: string }>("/api/bays", { name, kind }));
      toast.success(t(locale, "saved"));
      onDone(id);
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function remove() {
    try {
      await del(`/api/bays/${bay?.id}`);
      toast.success(t(locale, "removed"));
      onDone("");
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <Modal
      title={bay ? t(locale, "edit") : t(locale, "newBay")}
      onClose={onClose}
    >
      {error && (
        <div className="error-box" role="alert">
          {error}
        </div>
      )}
      <div className="form-grid">
        <Field label={t(locale, "name")}>
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t(locale, "kind")}>
          <input value={kind} onChange={(e) => setKind(e.target.value)} />
        </Field>
      </div>
      <div className="modal-foot">
        {bay && (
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
          text={`${bay?.name} — ${t(locale, "confirmDelete")}`}
          confirmLabel={t(locale, "deleteWord")}
          onClose={() => setDeleting(false)}
          onConfirm={remove}
        />
      )}
    </Modal>
  );
}
