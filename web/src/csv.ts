type Cell = string | number;

function escape(cell: Cell): string {
  const text = String(cell);
  // Planilha não pode interpretar texto digitado como fórmula.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Baixa um CSV separado por ponto e vírgula, com BOM para acentos na planilha. */
export function downloadCsv(name: string, rows: Cell[][]): void {
  const body = rows.map((row) => row.map(escape).join(";")).join("\r\n");
  const url = URL.createObjectURL(
    new Blob([`\ufeff${body}`], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export const csvMoney = (cents: number): string =>
  (cents / 100).toFixed(2).replace(".", ",");
