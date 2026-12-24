import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { t } from "./i18n";
import { useLocale } from "./locale";
import { useEscapeLayer } from "./layers";

const FOCUSABLE =
  'button:not(:disabled), input:not(:disabled):not([type="file"]), textarea:not(:disabled), a[href], [tabindex="0"]';

/** Prende o Tab na janela e devolve o foco a quem a abriu. */
function useFocusTrap() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const opener = document.activeElement as HTMLElement | null;
    const visible = () =>
      [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => el.checkVisibility?.({ visibilityProperty: true }) ?? true,
      );
    const first =
      box.querySelector<HTMLElement>("[data-autofocus]") ??
      box.querySelector<HTMLElement>(
        '.modal-body :is(input:not([type="file"], [type="checkbox"]), textarea, .select-btn:not(:disabled))',
      );
    (first ?? box).focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      // Com janelas empilhadas, só a do topo prende o foco.
      const open = document.querySelectorAll(".modal");
      if (open[open.length - 1] !== box) return;
      const items = visible();
      if (items.length === 0) return;
      const edge = event.shiftKey ? items[0] : items[items.length - 1];
      if (
        document.activeElement === edge ||
        !box.contains(document.activeElement)
      ) {
        event.preventDefault();
        items[event.shiftKey ? items.length - 1 : 0].focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  return ref;
}

export function Modal({
  title,
  onClose,
  children,
  wide,
  role = "dialog",
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  role?: "dialog" | "alertdialog";
}) {
  const locale = useLocale();
  const ref = useFocusTrap();
  useEscapeLayer(true, onClose);
  return createPortal(
    <div className="modal-back" role="presentation" onMouseDown={onClose}>
      <div
        ref={ref}
        className={wide ? "modal wide" : "modal"}
        role={role}
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2>{title}</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label={t(locale, "close")}
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** Confirmação própria para ações que apagam ou não se desfazem. */
export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string;
  text: string;
  confirmLabel: string;
  onConfirm: () => Promise<unknown> | void;
  onClose: () => void;
}) {
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} onClose={onClose} role="alertdialog">
      <p className="confirm-text">{text}</p>
      <div className="modal-foot">
        <button type="button" className="btn" data-autofocus onClick={onClose}>
          {t(locale, "keep")}
        </button>
        <button
          type="button"
          className="btn primary"
          disabled={busy}
          aria-busy={busy}
          onClick={() => {
            setBusy(true);
            void Promise.resolve(onConfirm()).finally(onClose);
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
