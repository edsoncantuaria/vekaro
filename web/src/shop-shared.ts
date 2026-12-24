import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorText, type Locale } from "./api";
import { t } from "./i18n";

export interface Customer {
  id: string;
  name: string;
  document: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  photo: string;
}
export interface Vehicle {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  plate: string;
  brand: string;
  model: string;
  year: number;
  color: string;
  fuel: string;
  km: number;
  notes: string;
  photo: string;
}
export interface Part {
  id: string;
  name: string;
  sku: string;
  brand: string;
  stock: number;
  minStock: number;
  costCents: number;
  priceCents: number;
  photo: string;
}
export interface Mechanic {
  id: string;
  name: string;
  specialty: string;
  phone: string;
  photo: string;
  active: number;
}
export interface Bay {
  id: string;
  name: string;
  kind: string;
}

export const mechanicLabel = (m: Mechanic, locale: Locale) =>
  m.active ? m.name : `${m.name} (${t(locale, "inactive")})`;

/** Espera a digitação assentar antes de consultar. */
export function useDebounced<T>(value: T, delay = 250): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

/** `path` nulo: nada a consultar ainda (ex.: falta escolher o veículo). */
export function useList<T>(path: string | null, key: string) {
  const [rows, setRows] = useState<T[]>([]);
  const [error, setError] = useState("");
  const [loadedPath, setLoadedPath] = useState("");
  const latest = useRef(0);
  const load = useCallback(async () => {
    const request = ++latest.current;
    if (path === null) {
      setRows([]);
      setError("");
      return;
    }
    try {
      const data = await api<Record<string, T[]>>(path);
      // Resposta atrasada não sobrescreve a escolha mais nova.
      if (request !== latest.current) return;
      setRows(data[key] ?? []);
      setError("");
    } catch (e) {
      if (request === latest.current) setError(errorText(e));
    } finally {
      if (request === latest.current) setLoadedPath(path);
    }
  }, [path, key]);
  useEffect(() => {
    void load();
  }, [load]);
  // Lista vazia de uma consulta ainda sem resposta é "carregando", não "vazio".
  const loading = path !== null && loadedPath !== path && rows.length === 0;
  // Só com a resposta na mão dá para oferecer o cadastro do que falta.
  const empty = loadedPath === path && !error && rows.length === 0;
  return { rows, error, loading, empty, load };
}
