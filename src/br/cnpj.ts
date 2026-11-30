import type { Random } from "../random.js";
import { mod11Digit, normalizeDocument } from "./document.js";

const ALPHANUMERIC = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const FIRST_WEIGHTS = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const SECOND_WEIGHTS = [6, ...FIRST_WEIGHTS];

/**
 * Character value for the check digits: its ASCII code minus 48, so digits keep their value and
 * A–Z become 17–42 (IN RFB 2.229/2024). For an all-digit CNPJ this is the classic algorithm.
 */
const values = (s: string) => [...s].map((c) => c.charCodeAt(0) - 48);

function checkDigits(base12: string): string {
  const first = mod11Digit(values(base12), FIRST_WEIGHTS);
  const second = mod11Digit([...values(base12), first], SECOND_WEIGHTS);
  return `${first}${second}`;
}

/**
 * 14 characters: an 8-character root, a 4-character branch (head office `0001` by default) and two
 * numeric check digits. Alphanumeric CNPJs draw the root from A–Z and 0–9, as issued from July 2026.
 */
export function generateCnpj(random: Random, opts: { alphanumeric?: boolean; branch?: number } = {}): string {
  const branch = opts.branch ?? 1;
  if (!Number.isInteger(branch) || branch < 1 || branch > 9999) {
    throw new RangeError("branch must be an integer from 1 to 9999");
  }
  for (;;) {
    const root = opts.alphanumeric
      ? Array.from({ length: 8 }, () => random.pick([...ALPHANUMERIC])).join("")
      : random.digits(8);
    if (/^(.)\1{7}$/.test(root)) continue;
    const base = root + String(branch).padStart(4, "0");
    return base + checkDigits(base);
  }
}

export function isValidCnpj(value: string): boolean {
  const cnpj = normalizeDocument(value);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj) || /^(.)\1{13}$/.test(cnpj)) return false;
  return checkDigits(cnpj.slice(0, 12)) === cnpj.slice(12);
}

export function formatCnpj(value: string): string {
  const c = normalizeDocument(value);
  return `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}/${c.slice(8, 12)}-${c.slice(12, 14)}`;
}
