import { useCallback, useEffect, useState } from "react";
import {
  api,
  centsFromInput,
  dateFmt,
  del,
  inputFromCents,
  money,
  plateFmt,
  post,
  put,
  type Charge,
  type Locale,
  type Order,
} from "./api";
import { t } from "./i18n";
import { Menu, Modal, StatusChip, Thumb, type MenuItem } from "./components";
import type { Ref } from "./panels-orders";
import {
  AddItemModal,
  ChargeModal,
  PaymentModal,
  QuoteModal,
} from "./order-modals";
import { ReceiptModal } from "./receipt";
import { OrderForm } from "./order-form";

export function Inspector({
  order: initial,
  locale,
  toast,
  onClose,
  onChanged,
}: {
  order: Order;
  locale: Locale;
  toast: (m: string) => void;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [order, setOrder] = useState(initial);
  const [charges, setCharges] = useState<Charge[]>([]);
  const [modal, setModal] = useState<string>("");
  const [tab, setTab] = useState<"summary" | "order">("summary");
  const [error, setError] = useState("");
  const [mechanics, setMechanics] = useState<Ref[]>([]);
  const [bays, setBays] = useState<Ref[]>([]);
  const [form, setForm] = useState({
    mechanicId: initial.mechanicId ?? "",
    bayId: initial.bayId ?? "",
    complaint: initial.complaint,
    diagnosis: initial.diagnosis,
    km: String(initial.km || ""),
    discount: inputFromCents(initial.discountCents),
    promisedAt: initial.promisedAt ? initial.promisedAt.slice(0, 16) : "",
  });

  const reload = useCallback(async () => {
    const data = await api<{ order: Order; charges: Charge[] }>(
      `/api/orders/${initial.id}`,
    );
    setOrder(data.order);
    setCharges(data.charges);
  }, [initial.id]);
  useEffect(() => {
    void reload().catch((e: Error) => setError(e.message));
    void Promise.all([
      api<{ mechanics: Ref[] }>("/api/mechanics"),
      api<{ bays: Ref[] }>("/api/bays"),
    ])
      .then(([m, b]) => {
        setMechanics(m.mechanics);
        setBays(b.bays);
      })
      .catch(() => undefined);
  }, [reload]);

  async function act(fn: () => Promise<unknown>) {
    try {
      setError("");
      await fn();
      await reload();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  const setStatus = (status: string) =>
    act(() => post(`/api/orders/${order.id}/status`, { status }));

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
            {order.customerPhone ? ` · ${order.customerPhone}` : ""}
          </div>
        </div>
        <StatusChip status={order.status} locale={locale} />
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
      <div
        className="inspector-tabs"
        role="tablist"
        aria-label={t(locale, "inspector")}
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "summary"}
          className={tab === "summary" ? "tab active" : "tab"}
          onClick={() => setTab("summary")}
        >
          {t(locale, "summaryTab")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "order"}
          className={tab === "order" ? "tab active" : "tab"}
          onClick={() => setTab("order")}
        >
          {t(locale, "orderTab")}
        </button>
      </div>
      <div className="inspector-body">
        {next && (
          <div className="next-step">
            <span className="next-step-label">{t(locale, "nextStep")}</span>
            <button type="button" className="btn primary" onClick={next.run}>
              {next.label}
            </button>
          </div>
        )}
        {error && <div className="error-box">{error}</div>}
        {tab === "summary" ? (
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
                      <Thumb
                        src={item.partPhoto ?? ""}
                        alt={item.description}
                      />
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="strong">{item.description}</div>
                      <div className="cell-sub">
                        {item.kind === "labor"
                          ? t(locale, "labor")
                          : t(locale, "part")}{" "}
                        · {item.qty} × {money(item.unitPriceCents, locale)}
                      </div>
                    </div>
                    <span>
                      {money(
                        Math.round(item.qty * item.unitPriceCents),
                        locale,
                      )}
                    </span>
                    {editable && (
                      <Menu
                        ariaLabel={t(locale, "moreActions")}
                        items={[
                          {
                            label: t(locale, "removeItem"),
                            danger: true,
                            onSelect: () =>
                              void act(() =>
                                del(`/api/orders/${order.id}/items/${item.id}`),
                              ),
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

            {charges.length > 0 && (
              <div>
                <h3>{t(locale, "charges")}</h3>
                {charges.map((charge) => (
                  <div className="item-row" key={charge.id}>
                    <div style={{ flex: 1 }}>
                      <div className="strong">
                        {money(charge.amountCents, locale)}
                      </div>
                      <div className="cell-sub">
                        {charge.provider}
                        {charge.method
                          ? ` · ${t(locale, charge.method as never)}`
                          : ""}{" "}
                        · {charge.installments}x ·{" "}
                        {charge.status === "paid"
                          ? t(locale, "paidStatus")
                          : t(locale, "pending")}
                      </div>
                      {charge.pixCode && charge.status !== "paid" && (
                        <div
                          className="cell-sub"
                          style={{ wordBreak: "break-all" }}
                        >
                          {t(locale, "pixCode")}: {charge.pixCode}
                        </div>
                      )}
                    </div>
                    {charge.checkoutUrl && charge.status !== "paid" && (
                      <a
                        className="btn small"
                        href={charge.checkoutUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {t(locale, "openCheckout")}
                      </a>
                    )}
                    {charge.status === "paid" && (
                      <button
                        type="button"
                        className="btn small"
                        onClick={() => setModal(`receipt:${charge.id}`)}
                      >
                        {t(locale, "receipt")}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <OrderForm
            form={form}
            setForm={setForm}
            mechanics={mechanics}
            bays={bays}
            locale={locale}
            onSave={() =>
              void act(() =>
                put(`/api/orders/${order.id}`, {
                  mechanicId: form.mechanicId || null,
                  bayId: form.bayId || null,
                  complaint: form.complaint,
                  diagnosis: form.diagnosis,
                  km: Number(form.km) || 0,
                  discountCents: centsFromInput(form.discount),
                  promisedAt: form.promisedAt
                    ? new Date(form.promisedAt).toISOString()
                    : "",
                  scheduledAt: order.scheduledAt,
                }),
              )
            }
          />
        )}
      </div>

      {(modal === "labor" || modal === "part") && (
        <AddItemModal
          kind={modal}
          order={order}
          locale={locale}
          onClose={() => setModal("")}
          onDone={() => {
            setModal("");
            void act(async () => undefined);
          }}
        />
      )}
      {modal === "quote" && (
        <QuoteModal
          order={order}
          locale={locale}
          toast={toast}
          onClose={() => setModal("")}
          onDone={() => void act(async () => undefined)}
        />
      )}
      {modal === "payment" && (
        <PaymentModal
          order={order}
          locale={locale}
          onClose={() => setModal("")}
          onDone={() => {
            setModal("");
            void act(async () => undefined);
          }}
        />
      )}
      {modal === "charge" && (
        <ChargeModal
          order={order}
          locale={locale}
          onClose={() => setModal("")}
          onDone={() => {
            setModal("");
            void act(async () => undefined);
          }}
        />
      )}
      {modal === "cancel" && (
        <Modal title={t(locale, "cancelOrder")} onClose={() => setModal("")}>
          <p>{t(locale, "confirmDelete")}</p>
          <div className="modal-foot">
            <button type="button" className="btn" onClick={() => setModal("")}>
              {t(locale, "cancel")}
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={() => {
                setModal("");
                void setStatus("cancelled");
              }}
            >
              {t(locale, "cancelOrder")}
            </button>
          </div>
        </Modal>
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
