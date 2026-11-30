import type { Random } from "../random.js";
import { mod11Digit, normalizeDocument } from "./document.js";
import type { Uf } from "./uf.js";

/**
 * The ninth digit of a CPF is the fiscal region that issued it. Region 0 (RS) is the same as 10 in
 * the Receita Federal table.
 */
const REGION_UFS: readonly (readonly Uf[])[] = [
  ["RS"],
  ["DF", "GO", "MT", "MS", "TO"],
  ["AC", "AM", "AP", "PA", "RO", "RR"],
  ["CE", "MA", "PI"],
  ["AL", "PB", "PE", "RN"],
  ["BA", "SE"],
  ["MG"],
  ["ES", "RJ"],
  ["SP"],
  ["PR", "SC"],
];

function regionOf(uf: Uf): number {
  return REGION_UFS.findIndex((ufs) => ufs.includes(uf));
}

const toDigits = (s: string) => [...s].map(Number);

function checkDigits(base9: string): string {
  const values = toDigits(base9);
  const first = mod11Digit(values, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const second = mod11Digit([...values, first], [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return `${first}${second}`;
}

/** 11 digits; with a state, the ninth digit is that state's fiscal region. Never a repeated-digit CPF. */
export function generateCpf(random: Random, opts: { uf?: Uf } = {}): string {
  for (;;) {
    const region = opts.uf ? String(regionOf(opts.uf)) : random.digits(1);
    const base = random.digits(8) + region;
    if (!/^(\d)\1{8}$/.test(base)) return base + checkDigits(base);
  }
}

export function isValidCpf(value: string): boolean {
  const cpf = normalizeDocument(value);
  if (!/^\d{11}$/.test(cpf) || /^(\d)\1{10}$/.test(cpf)) return false;
  return checkDigits(cpf.slice(0, 9)) === cpf.slice(9);
}

export function formatCpf(value: string): string {
  const d = normalizeDocument(value);
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`;
}

/** The states whose fiscal region issued this CPF, read from its ninth digit. */
export function cpfUfs(value: string): Uf[] {
  const digit = Number(normalizeDocument(value)[8]);
  return [...(REGION_UFS[digit] ?? [])].sort();
}
