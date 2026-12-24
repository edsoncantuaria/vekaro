import { useState, type ReactNode } from "react";
import { t } from "./i18n";
import { useLocale } from "./locale";
import { telHref } from "./masks";
import { StateChevron } from "./components";

/** Seção recolhível para os campos que não são obrigatórios no balcão. */
export function MoreFields({
  initiallyOpen,
  children,
}: {
  initiallyOpen: boolean;
  children: ReactNode;
}) {
  const locale = useLocale();
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <div className="full more">
      <button
        type="button"
        className="btn ghost more-toggle"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {t(locale, "moreDetails")}
        <StateChevron open={open} />
      </button>
      <div className={open ? "more-body open" : "more-body"}>
        <div className="more-clip">
          <div className="form-grid">{children}</div>
        </div>
      </div>
    </div>
  );
}

/** Aviso sob um seletor: diz o que falta e já oferece a saída. */
export function SelectHint({
  text,
  action,
  onAction,
}: {
  text: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <p className="select-hint">
      <span>{text}</span>
      {action && (
        <button type="button" className="btn small" onClick={onAction}>
          {action}
        </button>
      )}
    </p>
  );
}

export function PhoneLink({ phone }: { phone: string }) {
  if (!phone) return <>—</>;
  return (
    <a
      className="phone-link"
      href={telHref(phone)}
      onClick={(e) => e.stopPropagation()}
    >
      {phone}
    </a>
  );
}

export function LoadError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  const locale = useLocale();
  return (
    <div className="error-box load-error" role="alert">
      <span>{message}</span>
      <button type="button" className="btn small" onClick={onRetry}>
        {t(locale, "retry")}
      </button>
    </div>
  );
}
