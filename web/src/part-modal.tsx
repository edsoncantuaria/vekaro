import { useState } from "react";
import {
  centsFromInput,
  del,
  errorText,
  inputFromCents,
  post,
  put,
  type Locale,
} from "./api";
import { t } from "./i18n";
import {
  ConfirmDialog,
  Field,
  Modal,
  PhotoField,
  SubmitButton,
} from "./components";
import type { Part } from "./shop-shared";
import { MaskedInput } from "./masked-input";
import { maskInteger, maskMoney, toInteger } from "./masks";
import { useToast } from "./feedback";

export function PartModal({
  locale,
  part,
  onClose,
  onDone,
}: {
  locale: Locale;
  part: Part | null;
  onClose: () => void;
  onDone: (id: string) => void;
}) {
  const toast = useToast();
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState({
    name: part?.name ?? "",
    sku: part?.sku ?? "",
    brand: part?.brand ?? "",
    stock: part ? String(part.stock) : "0",
    minStock: part ? String(part.minStock) : "0",
    cost: part ? inputFromCents(part.costCents) : "",
    price: part ? inputFromCents(part.priceCents) : "",
    photo: part?.photo ?? "",
  });
  const [error, setError] = useState("");
  const set = (k: string, v: string) => setForm({ ...form, [k]: v });
  async function submit() {
    const payload = {
      name: form.name,
      sku: form.sku,
      brand: form.brand,
      stock: toInteger(form.stock),
      minStock: toInteger(form.minStock),
      costCents: centsFromInput(form.cost),
      priceCents: centsFromInput(form.price),
      photo: form.photo,
    };
    try {
      let id = part?.id ?? "";
      if (part) await put(`/api/parts/${id}`, payload);
      else ({ id } = await post<{ id: string }>("/api/parts", payload));
      toast.success(t(locale, "saved"));
      onDone(id);
    } catch (e) {
      setError(errorText(e));
    }
  }
  async function remove() {
    try {
      await del(`/api/parts/${part?.id}`);
      toast.success(t(locale, "removed"));
      onDone("");
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <Modal
      title={part ? t(locale, "edit") : t(locale, "newPart")}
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
              onChange={(e) => set("name", e.target.value)}
            />
          </Field>
        </div>
        <Field label={t(locale, "sku")}>
          <input
            value={form.sku}
            onChange={(e) => set("sku", e.target.value)}
          />
        </Field>
        <Field label={t(locale, "brand")}>
          <input
            value={form.brand}
            onChange={(e) => set("brand", e.target.value)}
          />
        </Field>
        <Field label={t(locale, "stock")}>
          <MaskedInput
            inputMode="numeric"
            value={form.stock}
            mask={maskInteger(6)}
            onChange={(value) => set("stock", value)}
          />
        </Field>
        <Field label={t(locale, "minStock")}>
          <MaskedInput
            inputMode="numeric"
            value={form.minStock}
            mask={maskInteger(6)}
            onChange={(value) => set("minStock", value)}
          />
        </Field>
        <Field label={t(locale, "cost")}>
          <MaskedInput
            inputMode="numeric"
            value={form.cost}
            mask={maskMoney}
            onChange={(value) => set("cost", value)}
          />
        </Field>
        <Field label={t(locale, "price")}>
          <MaskedInput
            inputMode="numeric"
            value={form.price}
            mask={maskMoney}
            onChange={(value) => set("price", value)}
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
      </div>
      <div className="modal-foot">
        {part && (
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
          text={`${part?.name} — ${t(locale, "confirmDelete")}`}
          confirmLabel={t(locale, "deleteWord")}
          onClose={() => setDeleting(false)}
          onConfirm={remove}
        />
      )}
    </Modal>
  );
}
