import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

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

export function useList<T>(path: string, key: string) {
  const [rows, setRows] = useState<T[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const data = await api<Record<string, T[]>>(path);
      setRows(data[key] ?? []);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [path, key]);
  useEffect(() => {
    void load();
  }, [load]);
  return { rows, error, load, setError };
}
