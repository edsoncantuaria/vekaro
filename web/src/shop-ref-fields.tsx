import { useEffect, useState } from "react";
import type { Locale } from "./api";
import { t } from "./i18n";
import { Field, Select } from "./components";
import { LoadError, SelectHint } from "./parts-ui";
import { mechanicLabel, useList, type Bay, type Mechanic } from "./shop-shared";
import { BayModal, MechanicModal } from "./team-modals";

/** Mecânico e box, com cadastro na hora quando não há nenhum. */
export function ShopRefFields({
  locale,
  mechanicId,
  bayId,
  onMechanic,
  onBay,
  keepMechanicId,
}: {
  locale: Locale;
  mechanicId: string;
  bayId: string;
  onMechanic: (id: string) => void;
  onBay: (id: string) => void;
  /** Mecânico já gravado continua na lista mesmo depois de inativado. */
  keepMechanicId?: string | null;
}) {
  const mechanics = useList<Mechanic>("/api/mechanics", "mechanics");
  const bays = useList<Bay>("/api/bays", "bays");
  const [adding, setAdding] = useState<"" | "mechanic" | "bay">("");
  // Valor preenchido de fora (ex.: ordem recém-criada) pode ser mais novo que a lista.
  const { load: loadMechanics } = mechanics;
  const { load: loadBays } = bays;
  useEffect(() => {
    if (mechanicId) void loadMechanics();
  }, [mechanicId, loadMechanics]);
  useEffect(() => {
    if (bayId) void loadBays();
  }, [bayId, loadBays]);
  const available = mechanics.rows.filter(
    (m) => m.active || m.id === keepMechanicId,
  );
  const failed = mechanics.error || bays.error;
  return (
    <>
      {failed && (
        <div className="full">
          <LoadError
            message={failed}
            onRetry={() => {
              void mechanics.load();
              void bays.load();
            }}
          />
        </div>
      )}
      <div>
        <Field label={t(locale, "mechanic")}>
          <Select
            ariaLabel={t(locale, "mechanic")}
            value={mechanicId}
            onChange={onMechanic}
            options={[
              { value: "", label: t(locale, "none") },
              ...available.map((m) => ({
                value: m.id,
                label: mechanicLabel(m, locale),
              })),
            ]}
          />
        </Field>
        {!mechanics.loading && !mechanics.error && available.length === 0 && (
          <SelectHint
            text={t(locale, "noMechanicYet")}
            action={t(locale, "newMechanic")}
            onAction={() => setAdding("mechanic")}
          />
        )}
      </div>
      <div>
        <Field label={t(locale, "bay")}>
          <Select
            ariaLabel={t(locale, "bay")}
            value={bayId}
            onChange={onBay}
            options={[
              { value: "", label: t(locale, "none") },
              ...bays.rows.map((b) => ({ value: b.id, label: b.name })),
            ]}
          />
        </Field>
        {bays.empty && (
          <SelectHint
            text={t(locale, "noBayYet")}
            action={t(locale, "newBay")}
            onAction={() => setAdding("bay")}
          />
        )}
      </div>
      {adding === "mechanic" && (
        <MechanicModal
          locale={locale}
          mechanic={null}
          onClose={() => setAdding("")}
          onDone={(id) => {
            setAdding("");
            onMechanic(id);
            void mechanics.load();
          }}
        />
      )}
      {adding === "bay" && (
        <BayModal
          locale={locale}
          bay={null}
          onClose={() => setAdding("")}
          onDone={(id) => {
            setAdding("");
            onBay(id);
            void bays.load();
          }}
        />
      )}
    </>
  );
}
