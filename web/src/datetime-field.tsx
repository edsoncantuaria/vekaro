import { useState } from "react";
import type { Locale } from "./api";
import { t } from "./i18n";
import { useDismiss } from "./layers";
import { localInput } from "./dates";
import { Select, StateChevron, type Option } from "./components";

const TIMES: Option[] = Array.from({ length: 26 }, (_, i) => {
  const value = `${String(7 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`;
  return { value, label: value };
});

const monthOf = (value: string) => {
  const date = value ? new Date(value) : new Date();
  return new Date(date.getFullYear(), date.getMonth(), 1);
};

/** Calendário próprio: valor ISO local "YYYY-MM-DDTHH:mm" ou vazio. */
export function DateTimeField({
  label,
  value,
  onChange,
  locale,
  dateOnly = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  locale: Locale;
  dateOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => monthOf(value));
  const ref = useDismiss<HTMLDivElement>(open, () => setOpen(false));
  const selected = value ? new Date(value) : null;
  const time = selected ? localInput(selected).slice(11) : "09:00";
  const firstDay = cursor.getDay();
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
    onChange(
      localInput(new Date(cursor.getFullYear(), cursor.getMonth(), day, h, m)),
    );
    if (dateOnly) setOpen(false);
  }
  const shiftMonth = (delta: number) =>
    setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1));
  const monthName = cursor.toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
  });
  return (
    <div className="field" ref={ref}>
      <span>{label}</span>
      <div className="datetime">
        <button
          type="button"
          className="select-btn"
          aria-label={label}
          aria-expanded={open}
          onClick={() => {
            if (!open) setCursor(monthOf(value));
            setOpen(!open);
          }}
        >
          <span>
            {selected
              ? selected.toLocaleString(locale, {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  ...(dateOnly ? {} : { hour: "2-digit", minute: "2-digit" }),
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
                aria-label={t(locale, "prevMonth")}
                onClick={() => shiftMonth(-1)}
              >
                ‹
              </button>
              <strong>{monthName}</strong>
              <button
                type="button"
                className="icon-btn"
                aria-label={t(locale, "nextMonth")}
                onClick={() => shiftMonth(1)}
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
            {!dateOnly && (
              <div className="cal-foot">
                <span>{t(locale, "time")}</span>
                <Select
                  ariaLabel={t(locale, "time")}
                  value={time}
                  options={
                    TIMES.some((o) => o.value === time)
                      ? TIMES
                      : [{ value: time, label: time }, ...TIMES]
                  }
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
            )}
          </div>
        )}
      </div>
    </div>
  );
}
