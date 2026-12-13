import { useState } from "react";
import {
  centsFromInput,
  inputFromCents,
  money,
  post,
  put,
  type Locale,
} from "./api";
import { t } from "./i18n";
import { Field, Modal, PhotoField, Thumb } from "./components";
import { useList, type Part } from "./shop-shared";

export function PartsPanel({ locale }: { locale: Locale }) {
  const [q, setQ] = useState("");
  const { rows, error, load } = useList<Part>(
    `/api/parts?q=${encodeURIComponent(q)}`,
    "parts",
  );
  const [editing, setEditing] = useState<Part | "new" | null>(null);
  return (
    <>
      <div className="main-head">
        <h1>{t(locale, "parts")}</h1>
        <span className="spacer" />
        <button
          type="button"
          className="btn primary"
          onClick={() => setEditing("new")}
        >
          {t(locale, "newPart")}
        </button>
      </div>
      {error && <div className="error-box">{error}</div>}
      <div className="toolbar">
        <input
          className="search"
          value={q}
          placeholder={t(locale, "search")}
          aria-label={t(locale, "search")}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <div className="panel table-wrap">
        {rows.length === 0 ? (
          <div className="empty-state">
            <p>{t(locale, "empty")}</p>
            <button
              type="button"
              className="btn primary"
              onClick={() => setEditing("new")}
            >
              {t(locale, "newPart")}
            </button>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t(locale, "part")}</th>
                <th>{t(locale, "sku")}</th>
                <th className="num">{t(locale, "stock")}</th>
                <th className="num">{t(locale, "minStock")}</th>
                <th className="num">{t(locale, "price")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    <span className="with-thumb">
                      <Thumb src={p.photo} alt={p.name} />
                      <span>
                        <span className="strong">{p.name}</span>
                        {p.brand && (
                          <span className="cell-sub"> · {p.brand}</span>
                        )}
                        {p.stock <= p.minStock && (
                          <>
                            <br />
                            <span className="chip">
                              <span
                                className="dot"
                                style={{ background: "var(--warn)" }}
                              />
                              {t(locale, "lowStock")}
                            </span>
                          </>
                        )}
                      </span>
                    </span>
                  </td>
                  <td>{p.sku || "—"}</td>
                  <td className="num strong">{p.stock}</td>
                  <td className="num">{p.minStock}</td>
                  <td className="num">{money(p.priceCents, locale)}</td>
                  <td className="num">
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => setEditing(p)}
                    >
                      {t(locale, "edit")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {editing && (
        <PartModal
          locale={locale}
          part={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            void load();
          }}
        />
      )}
    </>
  );
}

function PartModal({
  locale,
  part,
  onClose,
  onDone,
}: {
  locale: Locale;
  part: Part | null;
  onClose: () => void;
  onDone: () => void;
}) {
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
      stock: Number(form.stock) || 0,
      minStock: Number(form.minStock) || 0,
      costCents: centsFromInput(form.cost),
      priceCents: centsFromInput(form.price),
      photo: form.photo,
    };
    try {
      if (part) await put(`/api/parts/${part.id}`, payload);
      else await post("/api/parts", payload);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <Modal
      title={part ? t(locale, "edit") : t(locale, "newPart")}
      onClose={onClose}
    >
      {error && <div className="error-box">{error}</div>}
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
          <input
            inputMode="numeric"
            value={form.stock}
            onChange={(e) => set("stock", e.target.value)}
          />
        </Field>
        <Field label={t(locale, "minStock")}>
          <input
            inputMode="numeric"
            value={form.minStock}
            onChange={(e) => set("minStock", e.target.value)}
          />
        </Field>
        <Field label={t(locale, "cost")}>
          <input
            inputMode="decimal"
            value={form.cost}
            onChange={(e) => set("cost", e.target.value)}
          />
        </Field>
        <Field label={t(locale, "price")}>
          <input
            inputMode="decimal"
            value={form.price}
            onChange={(e) => set("price", e.target.value)}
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
        <button type="button" className="btn" onClick={onClose}>
          {t(locale, "cancel")}
        </button>
        <button
          type="button"
          className="btn primary"
          onClick={() => void submit()}
        >
          {t(locale, "save")}
        </button>
      </div>
    </Modal>
  );
}
