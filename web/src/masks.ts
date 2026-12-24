import { onlyDigits } from "../../src/br";

/** Telefone BR; número com outro código de país é mantido como foi digitado. */
export function maskPhone(value: string): string {
  const raw = value.trimStart();
  let digits = onlyDigits(raw);
  if (raw.startsWith("+")) {
    if (digits.length <= 2 || !digits.startsWith("55"))
      return raw.replace(/[^+\d ()-]/g, "").slice(0, 24);
    digits = digits.slice(2);
  } else if (digits.length > 11 && digits.startsWith("55")) {
    digits = digits.slice(2);
  }
  digits = digits.slice(0, 11);
  if (digits.length === 0) return "";
  if (digits.length <= 2) return `(${digits}`;
  const area = `(${digits.slice(0, 2)}) `;
  const number = digits.slice(2);
  const cut = digits.length === 11 ? 5 : 4;
  if (number.length <= cut) return `${area}${number}`;
  return `${area}${number.slice(0, cut)}-${number.slice(cut)}`;
}

/** Link tel: só com dígitos (e o + do país quando houver). */
export function telHref(phone: string): string {
  const digits = onlyDigits(phone);
  if (phone.trim().startsWith("+")) return `tel:+${digits}`;
  return `tel:${digits.length >= 10 && digits.length <= 11 ? "+55" : ""}${digits}`;
}

function applyPattern(value: string, pattern: string): string {
  let out = "";
  let used = 0;
  for (const slot of pattern) {
    if (used >= value.length) break;
    out += slot === "#" ? value[used++] : slot;
  }
  return out;
}

/** CPF enquanto couber em 11 dígitos; depois CNPJ (aceita letras). */
export function maskDocument(value: string): string {
  const plain = value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 14);
  return plain.length <= 11 && /^\d*$/.test(plain)
    ? applyPattern(plain, "###.###.###-##")
    : applyPattern(plain, "##.###.###/####-##");
}

const PLATE_SLOTS = [/[A-Z]/, /[A-Z]/, /[A-Z]/, /\d/, /[A-Z0-9]/, /\d/, /\d/];
/** ABC-1234 (antiga) ou ABC1D23 (Mercosul), descartando o que não cabe na posição. */
export function maskPlate(value: string): string {
  let plate = "";
  for (const char of value.toUpperCase()) {
    if (PLATE_SLOTS[plate.length]?.test(char)) plate += char;
  }
  return /^[A-Z]{3}\d\d/.test(plate)
    ? `${plate.slice(0, 3)}-${plate.slice(3)}`
    : plate;
}

/** Valor em reais preenchido pelos centavos: "16900" vira "169,00". */
export function maskMoney(value: string): string {
  const digits = onlyDigits(value).slice(0, 11);
  if (!digits || (Number(digits) === 0 && digits.length < 3)) return "";
  return (Number(digits) / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
  });
}

/** Inteiro com separador de milhar (quilometragem). */
export function maskThousands(value: string): string {
  const digits = onlyDigits(value).slice(0, 7);
  return digits ? Number(digits).toLocaleString("pt-BR") : "";
}

export const maskInteger =
  (length: number) =>
  (value: string): string =>
    onlyDigits(value).slice(0, length);

/** Quantidade com até duas casas, sempre com vírgula. */
export function maskQuantity(value: string): string {
  const [whole, ...rest] = value
    .replace(/\./g, ",")
    .replace(/[^\d,]/g, "")
    .split(",");
  const head = whole.slice(0, 5);
  return rest.length ? `${head},${rest.join("").slice(0, 2)}` : head;
}

export const toInteger = (value: string): number =>
  Number(onlyDigits(value)) || 0;
