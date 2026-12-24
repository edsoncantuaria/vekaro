/** Regras puras de dados brasileiros, usadas pelo servidor e pela interface. */

export const onlyDigits = (value: string): string => value.replace(/\D/g, "");

/** Caixa baixa e sem acento, para busca que encontra "Joao" em "João". */
export const fold = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Verdadeiro quando o termo aparece em algum dos textos, ignorando acento e caixa. */
export function matchesText(term: string, texts: string[]): boolean {
  const wanted = fold(term.trim());
  return !wanted || texts.some((text) => fold(text).includes(wanted));
}

const compact = (value: string): string =>
  value.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Busca de placa e telefone: compara só letras e números ("BRA-2E19" acha "BRA2E19"). */
export function matchesCode(term: string, code: string): boolean {
  const wanted = compact(term);
  return (
    wanted.length > 0 &&
    /^[\d\sA-Za-z()+.-]+$/.test(term.trim()) &&
    compact(code).includes(wanted)
  );
}

function checkDigit(base: string, maxWeight: number): number {
  let weight = 2;
  let sum = 0;
  for (let i = base.length - 1; i >= 0; i--) {
    sum += (base.charCodeAt(i) - 48) * weight;
    weight = weight === maxWeight ? 2 : weight + 1;
  }
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

function hasValidDigits(value: string, maxWeight: number): boolean {
  const base = value.slice(0, -2);
  const first = checkDigit(base, maxWeight);
  const second = checkDigit(`${base}${first}`, maxWeight);
  return value.slice(-2) === `${first}${second}`;
}

/** CPF (11 dígitos) ou CNPJ (14 posições, numérico ou alfanumérico). */
export function isValidDocument(raw: string): boolean {
  const value = compact(raw);
  if (/^(.)\1+$/.test(value)) return false;
  if (/^\d{11}$/.test(value)) return hasValidDigits(value, 11);
  if (/^[A-Z0-9]{12}\d{2}$/.test(value)) return hasValidDigits(value, 9);
  return false;
}

/** Documento novo ou alterado precisa conferir; o que já estava salvo continua aceito. */
export const isAcceptableDocument = (next: string, saved = ""): boolean =>
  compact(next) === "" ||
  compact(next) === compact(saved) ||
  isValidDocument(next);
