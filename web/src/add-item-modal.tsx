import { useEffect, useState } from "react";
import {
  centsFromInput,
  errorText,
  inputFromCents,
  post,
  type Locale,
  type Order,
} from "./api";
import { t } from "./i18n";
import { Field, Modal, Select, SubmitButton } from "./components";
import { MaskedInput } from "./masked-input";
import { maskInteger, maskMoney, maskQuantity } from "./masks";
import { LoadError, SelectHint } from "./parts-ui";
import { useList, type Part } from "./shop-shared";
import { PartModal } from "./part-modal";

export function AddItemModal({
  kind,
  order,
  locale,
  onClose,
  onDone,
}: {
  kind: "labor" | "part";
  order: Order;
  locale: Locale;
  onClose: () => void;
  onDone: () => void;
}) {
  const parts = useList<Part>(
    kind === "part" ? "/api/parts?options=1" : null,
    "parts",
  );
  const [addingPart, setAddingPart] = useState(false);
  const [partId, setPartId] = useState("");
  const [description, setDescription] = useState("");
  const [qty, setQty] = useState("1");
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");
  function pick(part: Part) {
    setPartId(part.id);
    setDescription(part.name);
    setPrice(inputFromCents(part.priceCents));
  }
  useEffect(() => {
    if (!partId && parts.rows[0]) pick(parts.rows[0]);
  }, [partId, parts.rows]);
  async function submit() {
    if (kind === "part" && !partId) {
      setError(t(locale, "choosePart"));
      return;
    }
    try {
      await post(`/api/orders/${order.id}/items`, {
        kind,
        partId: kind === "part" ? partId : null,
        description,
        qty: Number(qty.replace(",", ".")) || 0,
        unitPriceCents: centsFromInput(price),
      });
      onDone();
    } catch (e) {
      setError(errorText(e));
    }
  }
  return (
    <>
      <Modal
        title={kind === "labor" ? t(locale, "addLabor") : t(locale, "addPart")}
        onClose={onClose}
      >
        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}
        {parts.error && (
          <LoadError message={parts.error} onRetry={() => void parts.load()} />
        )}
        <div className="form-grid">
          {kind === "part" && (
            <div className="full">
              <Field label={t(locale, "part")}>
                <Select
                  ariaLabel={t(locale, "part")}
                  value={partId}
                  onChange={(v) => {
                    const part = parts.rows.find((p) => p.id === v);
                    if (part) pick(part);
                  }}
                  options={parts.rows.map((p) => ({
                    value: p.id,
                    label: `${p.name}${p.sku ? ` · ${p.sku}` : ""} · ${t(locale, "stock")} ${p.stock}`,
                  }))}
                />
              </Field>
              {parts.empty && (
                <SelectHint
                  text={t(locale, "noPartYet")}
                  action={t(locale, "newPart")}
                  onAction={() => setAddingPart(true)}
                />
              )}
            </div>
          )}
          <div className="full">
            <Field label={t(locale, "description")}>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
          </div>
          <Field label={t(locale, "qty")}>
            <MaskedInput
              inputMode={kind === "part" ? "numeric" : "decimal"}
              value={qty}
              mask={kind === "part" ? maskInteger(4) : maskQuantity}
              onChange={setQty}
            />
          </Field>
          <Field label={t(locale, "unitPrice")}>
            <MaskedInput
              inputMode="numeric"
              value={price}
              mask={maskMoney}
              onChange={setPrice}
            />
          </Field>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn" onClick={onClose}>
            {t(locale, "cancel")}
          </button>
          <SubmitButton onSubmit={submit}>{t(locale, "addItem")}</SubmitButton>
        </div>
      </Modal>
      {addingPart && (
        <PartModal
          locale={locale}
          part={null}
          onClose={() => setAddingPart(false)}
          onDone={() => {
            setAddingPart(false);
            void parts.load();
          }}
        />
      )}
    </>
  );
}
