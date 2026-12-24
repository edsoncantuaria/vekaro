import type { Locale } from "./api";

const pad = (n: number) => String(n).padStart(2, "0");

/** Data e hora no fuso do navegador, no formato do seletor. */
export const localInput = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** ISO do servidor (UTC) para o seletor local, sem deslocar o horário. */
export const inputFromIso = (iso: string): string =>
  iso ? localInput(new Date(iso)) : "";

export const isoFromInput = (value: string): string =>
  value ? new Date(value).toISOString() : "";

export const dayKey = (iso: string): string => inputFromIso(iso).slice(0, 10);

export const timeFmt = (iso: string, locale: Locale): string =>
  new Date(iso).toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
  });
