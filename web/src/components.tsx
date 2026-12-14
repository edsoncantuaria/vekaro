import { useEffect, useRef, useState, type ReactNode } from "react";
import { MorphIcon } from "morphicons/react";
import type { Locale } from "./api";
import { statusKey, t } from "./i18n";

/** Chevron de estado (fechado/aberto) com morph de mola; respeita reduced-motion do sistema. */
export function StateChevron({
  open,
  className = "chev",
}: {
  open: boolean;
  className?: string;
}) {
  return (
    <MorphIcon
      className={className}
      icon={open ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"}
      size={14}
      strokeWidth={2}
      reducedMotion="user"
      aria-hidden="true"
    />
  );
}

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="logo-mark"
    >
      <path
        d="M12 2.5 20.2 7.2v9.6L12 21.5 3.8 16.8V7.2Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle
        cx="12"
        cy="12"
        r="3.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
  );
}

export function StatusChip({
  status,
  locale,
}: {
  status: string;
  locale: Locale;
}) {
  return (
    <span className={`chip st-${status}`}>
      <span className="dot" aria-hidden="true" />
      {t(locale, statusKey(status))}
    </span>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export interface Option {
  value: string;
  label: string;
}
export function Select({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: string;
  options: Option[];
  onChange: (v: string) => void;
  ariaLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const current = options.find((o) => o.value === value);
  return (
    <div className="select" ref={ref}>
      <button
        type="button"
        className="select-btn"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span>{current?.label ?? value}</span>
        <StateChevron open={open} />
      </button>
      {open && (
        <div className="select-menu" role="listbox">
          {options.map((o) => (
            <button
              type="button"
              key={o.value}
              role="option"
              aria-selected={o.value === value}
              className={o.value === value ? "sel-opt active" : "sel-opt"}
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export interface MenuItem {
  label: string;
  danger?: boolean;
  onSelect: () => void;
}
/** Menu "…" próprio: ações secundárias fora do caminho principal. */
export function Menu({
  ariaLabel,
  items,
  triggerLabel,
}: {
  ariaLabel: string;
  items: MenuItem[];
  triggerLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  if (items.length === 0) return null;
  return (
    <div className="menu" ref={ref}>
      {triggerLabel ? (
        <button
          type="button"
          className="btn small"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {triggerLabel}
          <StateChevron open={open} />
        </button>
      ) : (
        <button
          type="button"
          className="icon-btn"
          aria-label={ariaLabel}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span aria-hidden="true">…</span>
        </button>
      )}
      {open && (
        <div
          className="select-menu menu-right"
          role="menu"
          aria-label={ariaLabel}
        >
          {items.map((item) => (
            <button
              type="button"
              key={item.label}
              role="menuitem"
              className={item.danger ? "sel-opt danger" : "sel-opt"}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="modal-back" role="presentation" onMouseDown={onClose}>
      <div
        className={wide ? "modal wide" : "modal"}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2>{title}</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Fechar"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function PhotoField({
  label,
  value,
  onChange,
  locale,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  locale: Locale;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  function pick(file: File | undefined) {
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, 800 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas
        .getContext("2d")
        ?.drawImage(img, 0, 0, canvas.width, canvas.height);
      onChange(canvas.toDataURL("image/jpeg", 0.82));
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }
  return (
    <div className="field">
      <span>{label}</span>
      <div className="photo-row">
        {value ? (
          <img className="photo-preview" src={value} alt={label} />
        ) : (
          <span className="photo-empty" aria-hidden="true">
            <Logo size={20} />
          </span>
        )}
        <button
          type="button"
          className="btn"
          onClick={() => inputRef.current?.click()}
        >
          {t(locale, "choosePhoto")}
        </button>
        {value && (
          <button
            type="button"
            className="btn ghost"
            onClick={() => onChange("")}
          >
            {t(locale, "removePhoto")}
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden-input"
          aria-label={label}
          onChange={(e) => pick(e.target.files?.[0])}
        />
      </div>
    </div>
  );
}

export function Thumb({ src, alt }: { src: string; alt: string }) {
  if (src) return <img className="thumb" src={src} alt={alt} />;
  return (
    <span className="thumb empty" aria-hidden="true">
      <Logo size={16} />
    </span>
  );
}

/** Calendário próprio: valor ISO local "YYYY-MM-DDTHH:mm" ou vazio. */
export function DateTimeField({
  label,
  value,
  onChange,
  locale,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  locale: Locale;
}) {
  const [open, setOpen] = useState(false);
  const initial = value ? new Date(value) : new Date();
  const [cursor, setCursor] = useState(
    new Date(initial.getFullYear(), initial.getMonth(), 1),
  );
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const selected = value ? new Date(value) : null;
  const time = selected
    ? `${String(selected.getHours()).padStart(2, "0")}:${String(selected.getMinutes()).padStart(2, "0")}`
    : "09:00";
  const times: Option[] = [];
  for (let h = 7; h <= 19; h++)
    for (const m of [0, 30])
      times.push({
        value: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
        label: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
      });
  const firstDay = new Date(
    cursor.getFullYear(),
    cursor.getMonth(),
    1,
  ).getDay();
  const daysInMonth = new Date(
    cursor.getFullYear(),
    cursor.getMonth() + 1,
    0,
  ).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstDay }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  function pickDay(day: number, timeValue: string) {
    const [h, m] = timeValue.split(":").map(Number);
    const d = new Date(cursor.getFullYear(), cursor.getMonth(), day, h, m);
    const pad = (n: number) => String(n).padStart(2, "0");
    onChange(
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`,
    );
  }
  const monthName = cursor.toLocaleDateString(
    locale === "pt-BR" ? "pt-BR" : locale,
    {
      month: "long",
      year: "numeric",
    },
  );
  return (
    <div className="field" ref={ref}>
      <span>{label}</span>
      <div className="datetime">
        <button
          type="button"
          className="select-btn"
          aria-label={label}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span>
            {selected
              ? selected.toLocaleString(locale === "pt-BR" ? "pt-BR" : locale, {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "—"}
          </span>
          <StateChevron open={open} />
        </button>
        {open && (
          <div className="calendar">
            <div className="cal-head">
              <button
                type="button"
                className="icon-btn"
                aria-label="Mês anterior"
                onClick={() =>
                  setCursor(
                    new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1),
                  )
                }
              >
                ‹
              </button>
              <strong>{monthName}</strong>
              <button
                type="button"
                className="icon-btn"
                aria-label="Próximo mês"
                onClick={() =>
                  setCursor(
                    new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1),
                  )
                }
              >
                ›
              </button>
            </div>
            <div className="cal-grid">
              {cells.map((day, i) =>
                day === null ? (
                  <span key={`e${i}`} />
                ) : (
                  <button
                    type="button"
                    key={day}
                    className={
                      selected &&
                      selected.getDate() === day &&
                      selected.getMonth() === cursor.getMonth() &&
                      selected.getFullYear() === cursor.getFullYear()
                        ? "cal-day active"
                        : "cal-day"
                    }
                    onClick={() => pickDay(day, time)}
                  >
                    {day}
                  </button>
                ),
              )}
            </div>
            <div className="cal-foot">
              <span>{t(locale, "time")}</span>
              <Select
                ariaLabel={t(locale, "time")}
                value={time}
                options={times}
                onChange={(v) =>
                  pickDay(selected?.getDate() ?? new Date().getDate(), v)
                }
              />
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
              >
                {t(locale, "remove")}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setOpen(false)}
              >
                {t(locale, "close")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export interface ToastAction {
  label: string;
  onSelect: () => void;
}
export type ToastFn = (message: string, action?: ToastAction) => void;

export function Toast({
  message,
  action,
  onDismiss,
}: {
  message: string;
  action?: ToastAction;
  onDismiss?: () => void;
}) {
  if (!message) return null;
  return (
    <div className="toast" role="status">
      <span>{message}</span>
      {action && (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            action.onSelect();
            onDismiss?.();
          }}
        >
          {action.label}
        </button>
      )}
    </div>
  );
}
