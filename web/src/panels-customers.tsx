import { useState } from "react";
import { del, post, put, type Locale } from "./api";
import { t } from "./i18n";
import { Field, Modal, PhotoField, Thumb } from "./components";
import { useList, type Customer } from "./shop-shared";

export function CustomersPanel({ locale }: { locale: Locale }) {
  const [q, setQ] = useState("");
  const { rows, error, load } = useList<Customer>(
    `/api/customers?q=${encodeURIComponent(q)}`,
    "customers",
  );
  const [editing, setEditing] = useState<Customer | "new" | null>(null);
  return (
    <>
      <div className="main-head">
        <h1>{t(locale, "customers")}</h1>
        <span className="spacer" />
        <button
          type="button"
          className="btn primary"
          onClick={() => setEditing("new")}
        >
          {t(locale, "newCustomer")}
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
              {t(locale, "newCustomer")}
            </button>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t(locale, "customer")}</th>
                <th>{t(locale, "document")}</th>
                <th>{t(locale, "phone")}</th>
                <th>{t(locale, "email")}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td>
                    <span className="with-thumb">
                      <Thumb src={c.photo} alt={c.name} />
                      <span className="strong">{c.name}</span>
                    </span>
                  </td>
                  <td>{c.document || "—"}</td>
                  <td>{c.phone || "—"}</td>
                  <td>{c.email || "—"}</td>
                  <td className="num">
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => setEditing(c)}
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
        <CustomerModal
          locale={locale}
          customer={editing === "new" ? null : editing}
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

function CustomerModal({
  locale,
  customer,
  onClose,
  onDone,
}: {
  locale: Locale;
  customer: Customer | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [form, setForm] = useState({
    name: customer?.name ?? "",
    document: customer?.document ?? "",
    phone: customer?.phone ?? "",
    email: customer?.email ?? "",
    address: customer?.address ?? "",
    notes: customer?.notes ?? "",
    photo: customer?.photo ?? "",
  });
  const [error, setError] = useState("");
  const set = (k: string, v: string) => setForm({ ...form, [k]: v });
  async function submit() {
    try {
      if (customer) await put(`/api/customers/${customer.id}`, form);
      else await post("/api/customers", form);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <Modal
      title={customer ? t(locale, "edit") : t(locale, "newCustomer")}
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
        <Field label={t(locale, "document")}>
          <input
            value={form.document}
            onChange={(e) => set("document", e.target.value)}
          />
        </Field>
        <Field label={t(locale, "phone")}>
          <input
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
          />
        </Field>
        <div className="full">
          <Field label={t(locale, "email")}>
            <input
              value={form.email}
              onChange={(e) => set("email", e.target.value)}
            />
          </Field>
        </div>
        <div className="full">
          <Field label={t(locale, "address")}>
            <input
              value={form.address}
              onChange={(e) => set("address", e.target.value)}
            />
          </Field>
        </div>
        <div className="full">
          <PhotoField
            label={t(locale, "photo")}
            value={form.photo}
            onChange={(v) => set("photo", v)}
            locale={locale}
          />
        </div>
        <div className="full">
          <Field label={t(locale, "notes")}>
            <textarea
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
            />
          </Field>
        </div>
      </div>
      <div className="modal-foot">
        {customer && (
          <button
            type="button"
            className="btn ghost danger"
            onClick={() =>
              void del(`/api/customers/${customer.id}`)
                .then(onDone)
                .catch((e: Error) => setError(e.message))
            }
          >
            {t(locale, "deleteWord")}
          </button>
        )}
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
