import { useEffect, useRef, useState } from "react";
import { StateChevron } from "./components";
import flagBr from "./assets/flags/br.svg";
import flagUs from "./assets/flags/us.svg";
import flagEs from "./assets/flags/es.svg";

export interface LanguageOption {
  value: string;
  code: string;
  name: string;
  flag: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { value: "pt-BR", code: "PT", name: "Português (Brasil)", flag: flagBr },
  { value: "en", code: "EN", name: "English (United States)", flag: flagUs },
  { value: "es", code: "ES", name: "Español (España)", flag: flagEs },
];

export function LanguagePicker({
  value,
  onChange,
  ariaLabel,
}: {
  value: string;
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
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, []);
  const current =
    LANGUAGE_OPTIONS.find((o) => o.value === value) ?? LANGUAGE_OPTIONS[0];
  return (
    <div className="lang-picker" ref={ref}>
      <button
        type="button"
        className="lang-btn"
        aria-label={`${ariaLabel}: ${current.name}`}
        data-tip={current.name}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <img
          className="lang-flag"
          src={current.flag}
          alt=""
          aria-hidden="true"
        />
        <span>{current.code}</span>
        <StateChevron open={open} className="lang-chev" />
      </button>
      {open && (
        <div className="lang-menu" role="listbox" aria-label={ariaLabel}>
          {LANGUAGE_OPTIONS.map((o) => (
            <button
              type="button"
              key={o.value}
              role="option"
              aria-selected={o.value === value}
              aria-label={o.name}
              data-tip={o.name}
              className={o.value === value ? "lang-opt active" : "lang-opt"}
              onClick={() => {
                onChange(o.value);
                setOpen(false);
              }}
            >
              <img
                className="lang-flag"
                src={o.flag}
                alt=""
                aria-hidden="true"
              />
              <span>{o.code}</span>
              {o.value === value && (
                <span aria-hidden="true" className="lang-check">
                  ✓
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
