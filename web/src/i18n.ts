import type { Locale } from "./api";
import { pt } from "./i18n-pt";
import { en } from "./i18n-en";
import { es } from "./i18n-es";

export type Key = keyof typeof pt;
const dicts: Record<Locale, Record<Key, string>> = { "pt-BR": pt, en, es };
export const t = (locale: Locale, key: Key): string =>
  dicts[locale][key] ?? pt[key];
export const statusKey = (status: string): Key => status as Key;
