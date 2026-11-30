import type { Random } from "../random.js";
import { ALL_DDDS, REGIONS, regionOf } from "./regions.js";
import type { Uf } from "./uf.js";

/**
 * "+55 DD 9NNNN-NNNN" for a mobile, "+55 DD NNNN-NNNN" (first digit 2–5) for a landline. Without
 * options the area code is drawn from every state.
 */
export function generatePhone(random: Random, opts: { uf?: Uf; ddd?: number; landline?: boolean } = {}): string {
  let ddd: number;
  if (opts.ddd !== undefined) {
    if (!ALL_DDDS.has(opts.ddd)) throw new RangeError(`area code ${opts.ddd} is not in use in Brazil`);
    ddd = opts.ddd;
  } else {
    ddd = random.pick(opts.uf ? regionOf(opts.uf).ddds : REGIONS.flatMap((r) => r.ddds));
  }
  const subscriber = opts.landline
    ? `${random.int(2, 5)}${random.digits(3)}-${random.digits(4)}`
    : `9${random.digits(4)}-${random.digits(4)}`;
  return `+55 ${ddd} ${subscriber}`;
}

/**
 * Accepts the usual ways of writing a Brazilian number, with or without +55, spaces, parentheses
 * and dashes. Checks the area code exists and the subscriber number has a possible shape.
 */
export function isValidPhone(value: string): boolean {
  if (!/^\+?[\d\s()-]+$/.test(value.trim())) return false;
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) digits = digits.slice(2);
  if (digits.length !== 10 && digits.length !== 11) return false;
  if (!ALL_DDDS.has(Number(digits.slice(0, 2)))) return false;
  const first = digits[2] ?? "";
  return digits.length === 11 ? first === "9" : "2345".includes(first);
}
