/** Uma única fonte para a busca do topo, a barra de filtros e o relatório. */
export interface OrderFilters {
  q: string;
  status: string;
  mechanicId: string;
  period: "" | "month" | "30" | "90";
  balance: boolean;
}
export const NO_FILTERS: OrderFilters = {
  q: "",
  status: "",
  mechanicId: "",
  period: "",
  balance: false,
};

export function periodStart(period: OrderFilters["period"]): string {
  if (!period) return "";
  const now = new Date();
  if (period === "month")
    return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - Number(period),
  ).toISOString();
}

export function ordersPath(f: OrderFilters): string {
  const params = new URLSearchParams();
  if (f.q) params.set("q", f.q);
  if (f.status) params.set("status", f.status);
  if (f.mechanicId) params.set("mechanicId", f.mechanicId);
  if (f.period) params.set("from", periodStart(f.period));
  if (f.balance) params.set("balance", "1");
  return `/api/orders?${params.toString()}`;
}
