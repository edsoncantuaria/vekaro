import { useCallback, useEffect, useRef, useState } from "react";
import {
  api,
  dateFmt,
  del,
  errorText,
  money,
  plateFmt,
  post,
  type Charge,
  type Locale,
  type Order,
  type OrderItem,
} from "./api";
import { t } from "./i18n";
import {
  ConfirmDialog,
  Menu,
  StatusChip,
  Thumb,
  type MenuItem,
} from "./components";
import { AddItemModal } from "./add-item-modal";
import { ChargeModal, PaymentModal, QuoteModal } from "./order-modals";
import { ReceiptModal } from "./receipt";
import { EditOrderModal } from "./order-form";
import { OrderCharges } from "./order-charges";
import { OrderSheetModal } from "./order-sheet";
import { PhoneLink } from "./parts-ui";
import { useEscapeLayer } from "./layers";
import { useToast } from "./feedback";

export function Inspector({
  order: initial,
  locale,
  onClose,
  onChanged,
}: {
  order: Order;
  locale: Locale;
  onClose: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [order, setOrder] = useState(initial);
  const [charges, setCharges] = useState<Charge[]>([]);
  const [modal, setModal] = useState<string>("");
  const [removing, setRemoving] = useState<OrderItem | null>(null);
  const [confirmingPix, setConfirmingPix] = useState<Charge | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  useEscapeLayer(true, onClose);

  const reload = useCallback(async () => {
    const data = await api<{ order: Order; charges: Charge[] }>(
      `/api/orders/${initial.id}`,
    );
    setOrder(data.order);
    setCharges(data.charges);
  }, [initial.id]);
  useEffect(() => {
    void reload().catch((e: unknown) => setError(errorText(e)));
  }, [reload]);

  /** Atualiza a ordem depois de uma mudança, sem aceitar clique duplo. */
  async function act(fn: () => Promise<unknown>, done: string) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      setError("");
      await fn();
      if (done) toast.success(done);
      await reload();
      onChanged();
    } catch (e) {
      setError(errorText(e));
      toast.error(errorText(e));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  const refresh = (done: string) => {
    setModal("");
    void act(async () => undefined, done);
  };
  const setStatus = (status: string) =>
    act(
      () => post(`/api/orders/${order.id}/status`, { status }),
      t(locale, "statusUpdated"),
    );

  const editable = !["delivered", "cancelled"].includes(order.status);
  const quoteStage = ["quote", "awaiting_approval", "rejected"].includes(
    order.status,
  );

  /** Identidade do inspetor: a próxima ação da ordem, sempre no topo. */
  function nextAction(): { label: string; run: () => void } | null {
    if (quoteStage)
      return { label: t(locale, "sendQuote"), run: () => setModal("quote") };
    if (order.status === "approved")
      return {
        label: t(locale, "startService"),
        run: () => void setStatus("in_progress"),
      };
    if (order.status === "in_progress")
      return {
        label: t(locale, "markReady"),
        run: () => void setStatus("ready"),
      };
    if (order.status === "ready")
      return {
        label: t(locale, "deliver"),
        run: () => void setStatus("delivered"),
      };
    if (order.status === "delivered" && order.balanceCents > 0)
      return {
        label: t(locale, "registerPayment"),
        run: () => setModal("payment"),
      };
    return null;
  }
  const next = nextAction();

  const moreItems: MenuItem[] = [
    ...(quoteStage
      ? [
          {
            label: t(locale, "approveLocal"),
            onSelect: () => void setStatus("approved"),
          },
        ]
      : []),
    ...(order.status === "rejected"
      ? [
          {
            label: t(locale, "backToQuote"),
            onSelect: () => void setStatus("quote"),
          },
        ]
      : []),
    {
      label: t(locale, "printOrder"),
      onSelect: () => setModal("sheet"),
    },
    ...(editable
      ? [
          {
            label: t(locale, "cancelOrder"),
            danger: true,
            onSelect: () => setModal("cancel"),
          },
        ]
      : []),
  ];

  return (
    <aside className="inspector" aria-label={t(locale, "inspector")}>
      <div className="inspector-head">
        <Thumb src={order.vehiclePhoto} alt={plateFmt(order.plate)} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2>
            {t(locale, "order")} #{order.number} · {plateFmt(order.plate)}
          </h2>
          <div className="muted">
            {order.brand} {order.model} · {order.customerName}
            {order.customerPhone && (
              <>
                {" · "}
                <PhoneLink phone={order.customerPhone} />
              </>
            )}
          </div>
          <div style={{ marginTop: 6 }}>
            <StatusChip status={order.status} locale={locale} stamp />
          </div>
        </div>
        <Menu ariaLabel={t(locale, "moreActions")} items={moreItems} />
        <button
          type="button"
          className="icon-btn"
          aria-label={t(locale, "close")}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className="inspector-body">
        <div className="next-step">
          {next && (
            <>
              <span className="next-step-label">{t(locale, "nextStep")}</span>
              <button
                type="button"
                className="btn primary"
                disabled={busy}
                aria-busy={busy}
                onClick={next.run}
              >
                {next.label}
              </button>
            </>
          )}
          <span style={{ flex: 1 }} />
          {editable && (
            <button
              type="button"
              className="btn"
              onClick={() => setModal("edit")}
            >
              {t(locale, "editOrder")}
            </button>
          )}
        </div>
        {error && (
          <div className="error-box" role="alert">
            {error}
          </div>
        )}
        <>
          {order.decidedBy && (
            <div className="notice-box">
              {t(locale, "decidedBy")}: <strong>{order.decidedBy}</strong> ·{" "}
              {dateFmt(order.decidedAt, locale)}
            </div>
          )}
          <div>
            <div className="section-head">
              <h3>
                {t(locale, "labor")} + {t(locale, "partsWord")}
              </h3>
              {editable && (
                <Menu
                  ariaLabel={t(locale, "addItem")}
                  triggerLabel={t(locale, "addItem")}
                  items={[
                    {
                      label: t(locale, "addLabor"),
                      onSelect: () => setModal("labor"),
                    },
                    {
                      label: t(locale, "addPart"),
                      onSelect: () => setModal("part"),
                    },
                  ]}
                />
              )}
            </div>
            {order.items.length === 0 ? (
              <p className="muted">{t(locale, "empty")}</p>
            ) : (
              order.items.map((item) => (
                <div className="item-row" key={item.id}>
                  {item.kind === "part" && (
                    <Thumb src={item.partPhoto ?? ""} alt={item.description} />
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="strong">{item.description}</div>
                    <div className="cell-sub">
                      {item.kind === "labor"
                        ? t(locale, "labor")
                        : t(locale, "part")}{" "}
                      · {item.qty.toLocaleString(locale)} ×{" "}
                      {money(item.unitPriceCents, locale)}
                    </div>
                  </div>
                  <span>
                    {money(Math.round(item.qty * item.unitPriceCents), locale)}
                  </span>
                  {editable && (
                    <Menu
                      ariaLabel={t(locale, "moreActions")}
                      items={[
                        {
                          label: t(locale, "removeItem"),
                          danger: true,
                          onSelect: () => setRemoving(item),
                        },
                      ]}
                    />
                  )}
                </div>
              ))
            )}
            <div className="totals">
              <div className="row">
                <span>{t(locale, "labor")}</span>
                <span>{money(order.laborCents, locale)}</span>
              </div>
              <div className="row">
                <span>{t(locale, "partsWord")}</span>
                <span>{money(order.partsCents, locale)}</span>
              </div>
              {order.discountCents > 0 && (
                <div className="row">
                  <span>{t(locale, "discount")}</span>
                  <span>−{money(order.discountCents, locale)}</span>
                </div>
              )}
              <div className="row grand">
                <span>{t(locale, "total")}</span>
                <span>{money(order.totalCents, locale)}</span>
              </div>
              <div className="row">
                <span>{t(locale, "paid")}</span>
                <span>{money(order.paidCents, locale)}</span>
              </div>
              <div className="row">
                <span>{t(locale, "balance")}</span>
                <span>{money(order.balanceCents, locale)}</span>
              </div>
            </div>
          </div>

          {order.balanceCents > 0 &&
            !["cancelled", "rejected"].includes(order.status) && (
              <div className="actions-row">
                {order.status !== "delivered" && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setModal("payment")}
                  >
                    {t(locale, "registerPayment")}
                  </button>
                )}
                <button
                  type="button"
                  className="btn"
                  onClick={() => setModal("charge")}
                >
                  {t(locale, "charge")}
                </button>
              </div>
            )}

          <OrderCharges
            charges={charges}
            locale={locale}
            onReceipt={(id) => setModal(`receipt:${id}`)}
            onConfirmPix={setConfirmingPix}
          />
        </>
      </div>

      {modal === "edit" && (
        <EditOrderModal
          order={order}
          locale={locale}
          onClose={() => {
            setModal("");
            // Mecânico ou box cadastrado aqui precisa chegar aos filtros.
            onChanged();
          }}
          onSaved={() => refresh(t(locale, "saved"))}
        />
      )}
      {(modal === "labor" || modal === "part") && (
        <AddItemModal
          kind={modal}
          order={order}
          locale={locale}
          onClose={() => setModal("")}
          onDone={() => refresh(t(locale, "itemAdded"))}
        />
      )}
      {modal === "quote" && (
        <QuoteModal
          order={order}
          locale={locale}
          onClose={() => setModal("")}
          onDone={() => void act(async () => undefined, "")}
        />
      )}
      {modal === "payment" && (
        <PaymentModal
          order={order}
          locale={locale}
          onClose={() => setModal("")}
          onDone={() => refresh(t(locale, "paymentSaved"))}
        />
      )}
      {modal === "charge" && (
        <ChargeModal
          order={order}
          locale={locale}
          onClose={() => setModal("")}
          onDone={() => refresh(t(locale, "chargeCreated"))}
        />
      )}
      {modal === "cancel" && (
        <ConfirmDialog
          title={t(locale, "cancelOrder")}
          text={t(locale, "confirmCancelOrder")}
          confirmLabel={t(locale, "cancelOrder")}
          onClose={() => setModal("")}
          onConfirm={() => setStatus("cancelled")}
        />
      )}
      {removing && (
        <ConfirmDialog
          title={t(locale, "removeItem")}
          text={`${removing.description} — ${t(locale, "confirmRemoveItem")}`}
          confirmLabel={t(locale, "removeItem")}
          onClose={() => setRemoving(null)}
          onConfirm={() =>
            act(
              () => del(`/api/orders/${order.id}/items/${removing.id}`),
              t(locale, "itemRemoved"),
            )
          }
        />
      )}
      {confirmingPix && (
        <ConfirmDialog
          title={t(locale, "confirmPix")}
          text={`${money(confirmingPix.amountCents, locale)} — ${t(locale, "confirmPixText")}`}
          confirmLabel={t(locale, "confirmPix")}
          onClose={() => setConfirmingPix(null)}
          onConfirm={() =>
            act(
              () =>
                post(
                  `/api/orders/${order.id}/charges/${confirmingPix.id}/confirm`,
                  {},
                ),
              t(locale, "paymentSaved"),
            )
          }
        />
      )}
      {modal === "sheet" && (
        <OrderSheetModal
          order={order}
          locale={locale}
          onClose={() => setModal("")}
        />
      )}
      {modal.startsWith("receipt:") && (
        <ReceiptModal
          order={order}
          chargeId={modal.slice("receipt:".length)}
          locale={locale}
          onClose={() => setModal("")}
        />
      )}
    </aside>
  );
}
