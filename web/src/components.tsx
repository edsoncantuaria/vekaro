import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Check, ChevronDown, Gauge } from "lucide-react";
import type { Locale } from "./api";
import { statusKey, t } from "./i18n";
import { useLocale } from "./locale";
import { useDismiss } from "./layers";
import { fold } from "../../src/br";

export function StateChevron({
  open,
  className = "chev",
}: {
  open: boolean;
  className?: string;
}) {
  return (
    <ChevronDown
      className={className}
      size={14}
      strokeWidth={2}
      aria-hidden="true"
      style={{
        transform: open ? "rotate(180deg)" : undefined,
        transition: "transform 160ms var(--ease-gauge)",
      }}
    />
  );
}

export { Modal, ConfirmDialog } from "./modal";
export { DateTimeField } from "./datetime-field";

export function Logo({ size = 22 }: { size?: number }) {
  const box = size + 10;
  return (
    <span
      className="logo-mark"
      style={{ width: box, height: box }}
      aria-hidden="true"
    >
      <Gauge size={Math.round(box * 0.64)} strokeWidth={2} />
    </span>
  );
}

export function StatusChip({
  status,
  locale,
  stamp = false,
}: {
  status: string;
  locale: Locale;
  /** Carimbo ao mudar de status (só depois da montagem, nunca na primeira renderização). */
  stamp?: boolean;
}) {
  const [stamps, setStamps] = useState(0);
  const last = useRef(status);
  useEffect(() => {
    if (!stamp || last.current === status) return;
    last.current = status;
    setStamps((n) => n + 1);
  }, [status, stamp]);
  return (
    <span
      key={stamps}
      className={`chip st-${status}${stamps > 0 ? " stamped" : ""}`}
    >
      <span className="dot" aria-hidden="true" />
      {t(locale, statusKey(status))}
    </span>
  );
}

export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error && (
        <span className="field-error" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}

/** Botão primário de envio: trava durante a chamada para evitar clique duplo. */
export function SubmitButton({
  onSubmit,
  style,
  className = "btn primary",
  children,
}: {
  onSubmit: () => void | Promise<void>;
  style?: CSSProperties;
  className?: string;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={className}
      style={style}
      disabled={busy}
      aria-busy={busy}
      onClick={() => {
        if (busy) return;
        setBusy(true);
        void Promise.resolve(onSubmit()).finally(() => setBusy(false));
      }}
    >
      {children}
    </button>
  );
}

/** Caixa de seleção própria: input nativo oculto (teclado, espaço, leitor de tela)
 *  e caixa desenhada na identidade; a linha inteira é o alvo de toque. */
export function Checkbox({
  checked,
  onChange,
  children,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className={disabled ? "check disabled" : "check"}>
      <input
        type="checkbox"
        className="check-input"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="check-box" aria-hidden="true">
        <Check size={14} strokeWidth={3} />
      </span>
      <span className="check-label">{children}</span>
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
  disabled = false,
  invalid = false,
  action,
}: {
  value: string;
  options: Option[];
  onChange: (v: string) => void;
  ariaLabel: string;
  disabled?: boolean;
  invalid?: boolean;
  /** Saída para lista sem cadastro: aparece no fim do menu. */
  action?: { note: string; label: string; onSelect: () => void };
}) {
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  const current = options.find((o) => o.value === value);
  const searchable = options.length > 8;
  const shown = searchable
    ? options.filter((o) => fold(o.label).includes(fold(filter)))
    : options;
  return (
    <div className="select" ref={ref}>
      <button
        type="button"
        className="select-btn"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => {
          setFilter("");
          setOpen(!open);
        }}
      >
        <span>{current?.label ?? "—"}</span>
        <StateChevron open={open} />
      </button>
      {open && (
        <div className="select-menu" role="listbox">
          {searchable && (
            <input
              className="select-filter"
              value={filter}
              placeholder={t(locale, "search")}
              aria-label={t(locale, "search")}
              onChange={(e) => setFilter(e.target.value)}
              autoFocus
            />
          )}
          {shown.map((o) => (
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
          {shown.length === 0 && (
            <p className="muted select-none">{t(locale, "noResults")}</p>
          )}
          {action && (
            <div className="select-action">
              <p className="muted select-none">{action.note}</p>
              <button
                type="button"
                className="btn small"
                onClick={() => {
                  setOpen(false);
                  ref.current?.querySelector("button")?.focus();
                  action.onSelect();
                }}
              >
                {action.label}
              </button>
            </div>
          )}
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
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));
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
                // O foco volta ao gatilho para a janela aberta saber para onde devolver.
                ref.current?.querySelector("button")?.focus();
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
