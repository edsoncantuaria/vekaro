import { useState } from "react";
import type { Locale } from "./api";
import { t } from "./i18n";
import { Thumb } from "./components";
import { useList, type Bay, type Mechanic } from "./shop-shared";
import { maskPhone } from "./masks";
import { LoadError, PhoneLink } from "./parts-ui";
import { Tabs } from "./tabs";
import { BayModal, MechanicModal } from "./team-modals";

export function TeamPanel({ locale }: { locale: Locale }) {
  const mechanics = useList<Mechanic>("/api/mechanics", "mechanics");
  const bays = useList<Bay>("/api/bays", "bays");
  const [editing, setEditing] = useState<Mechanic | "new" | null>(null);
  const [editingBay, setEditingBay] = useState<Bay | "new" | null>(null);
  const [tab, setTab] = useState<"mechanics" | "bays">("mechanics");
  return (
    <>
      <div className="main-head">
        <h1>{t(locale, "team")}</h1>
        <span className="spacer" />
        <button
          type="button"
          className="btn primary"
          onClick={() =>
            tab === "mechanics" ? setEditing("new") : setEditingBay("new")
          }
        >
          {t(locale, tab === "mechanics" ? "newMechanic" : "newBay")}
        </button>
      </div>
      {(mechanics.error || bays.error) && (
        <LoadError
          message={mechanics.error || bays.error}
          onRetry={() => {
            void mechanics.load();
            void bays.load();
          }}
        />
      )}
      <Tabs
        label={t(locale, "team")}
        active={tab}
        onChange={setTab}
        tabs={[
          { key: "mechanics", label: t(locale, "tabMechanics") },
          { key: "bays", label: t(locale, "tabBays") },
        ]}
      >
        {tab === "mechanics" ? (
          <div className="panel">
            {mechanics.loading ? (
              <div className="empty-state">{t(locale, "loading")}</div>
            ) : mechanics.rows.length === 0 ? (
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
                              {m.active ? "" : ` · ${t(locale, "inactive")}`}
                              {m.phone && (
                                <>
                                  {" · "}
                                  <PhoneLink phone={maskPhone(m.phone)} />
                                </>
                              )}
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
        ) : (
          <div className="panel">
            {bays.loading ? (
              <div className="empty-state">{t(locale, "loading")}</div>
            ) : bays.rows.length === 0 ? (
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
        )}
      </Tabs>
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
