import { useState } from "react";
import { del, post, put, type Locale } from "./api";
import { t } from "./i18n";
import { Field, Modal, PhotoField, Thumb } from "./components";
import { useList, type Bay, type Mechanic } from "./shop-shared";

export function TeamPanel({ locale }: { locale: Locale }) {
  const mechanics = useList<Mechanic>("/api/mechanics", "mechanics");
  const bays = useList<Bay>("/api/bays", "bays");
  const [editing, setEditing] = useState<Mechanic | "new" | null>(null);
  const [editingBay, setEditingBay] = useState<Bay | "new" | null>(null);
  return (
    <>
      <div className="main-head">
        <h1>{t(locale, "team")}</h1>
      </div>
      {(mechanics.error || bays.error) && (
        <div className="error-box">{mechanics.error || bays.error}</div>
      )}
      <div className="two-col">
        <div>
          <div className="main-head">
            <h2>{t(locale, "mechanicsWord")}</h2>
            <span className="spacer" />
            <button
              type="button"
              className="btn primary"
              onClick={() => setEditing("new")}
            >
              {t(locale, "newMechanic")}
            </button>
          </div>
          <div className="panel">
            {mechanics.rows.length === 0 ? (
              <div className="empty-state">
                <p>{t(locale, "empty")}</p>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => setEditing("new")}
                >
                  {t(locale, "newMechanic")}
                </button>
              </div>
            ) : (
              <table>
                <tbody>
                  {mechanics.rows.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <span className="with-thumb">
                          <Thumb src={m.photo} alt={m.name} />
                          <span>
                            <span className="strong">{m.name}</span>
                            <br />
                            <span className="cell-sub">
                              {m.specialty || "—"}
                              {m.active ? "" : ` · ${t(locale, "cancelled")}`}
                            </span>
                          </span>
                        </span>
                      </td>
                      <td className="num">
                        <button
                          type="button"
                          className="btn small"
                          onClick={() => setEditing(m)}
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
        </div>
        <div>
          <div className="main-head">
            <h2>{t(locale, "baysWord")}</h2>
            <span className="spacer" />
            <button
              type="button"
              className="btn primary"
              onClick={() => setEditingBay("new")}
            >
              {t(locale, "newBay")}
            </button>
          </div>
          <div className="panel">
            {bays.rows.length === 0 ? (
              <div className="empty-state">
                <p>{t(locale, "empty")}</p>
                <button
                  type="button"
                  className="btn primary"
                  onClick={() => setEditingBay("new")}
                >
                  {t(locale, "newBay")}
                </button>
              </div>
            ) : (
              <table>
                <tbody>
                  {bays.rows.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <span className="strong">{b.name}</span>
                        {b.kind && (
                          <span className="cell-sub"> · {b.kind}</span>
                        )}
                      </td>
                      <td className="num">
                        <button
                          type="button"
                          className="btn small"
                          onClick={() => setEditingBay(b)}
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
        </div>
      </div>
      {editing && (
        <MechanicModal
          locale={locale}
          mechanic={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            void mechanics.load();
          }}
        />
      )}
      {editingBay && (
        <BayModal
          locale={locale}
          bay={editingBay === "new" ? null : editingBay}
          onClose={() => setEditingBay(null)}
          onDone={() => {
            setEditingBay(null);
            void bays.load();
          }}
        />
      )}
    </>
  );
}

function MechanicModal({
  locale,
  mechanic,
  onClose,
  onDone,
}: {
  locale: Locale;
  mechanic: Mechanic | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [form, setForm] = useState({
    name: mechanic?.name ?? "",
    specialty: mechanic?.specialty ?? "",
    phone: mechanic?.phone ?? "",
    photo: mechanic?.photo ?? "",
    active: mechanic ? mechanic.active === 1 : true,
  });
  const [error, setError] = useState("");
  async function submit() {
    try {
      if (mechanic) await put(`/api/mechanics/${mechanic.id}`, form);
      else await post("/api/mechanics", form);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <Modal
      title={mechanic ? t(locale, "edit") : t(locale, "newMechanic")}
      onClose={onClose}
    >
      {error && <div className="error-box">{error}</div>}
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
          <input
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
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
        <label className="field">
          <span>
            <input
              type="checkbox"
              style={{ width: "auto", minHeight: 0, marginRight: 8 }}
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
            />
            {t(locale, "active")}
          </span>
        </label>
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

function BayModal({
  locale,
  bay,
  onClose,
  onDone,
}: {
  locale: Locale;
  bay: Bay | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [name, setName] = useState(bay?.name ?? "");
  const [kind, setKind] = useState(bay?.kind ?? "");
  const [error, setError] = useState("");
  async function submit() {
    try {
      if (bay) await put(`/api/bays/${bay.id}`, { name, kind });
      else await post("/api/bays", { name, kind });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <Modal
      title={bay ? t(locale, "edit") : t(locale, "newBay")}
      onClose={onClose}
    >
      {error && <div className="error-box">{error}</div>}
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
            className="btn ghost danger"
            onClick={() =>
              void del(`/api/bays/${bay.id}`)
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
