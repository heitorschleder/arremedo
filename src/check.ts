import { ufForCep } from "./br/address.js";
import { BrCodeError, parseBrCode } from "./br/brcode.js";
import { isValidCnpj } from "./br/cnpj.js";
import { cpfUfs, isValidCpf } from "./br/cpf.js";
import { normalizeDocument } from "./br/document.js";
import { isValidPhone } from "./br/phone.js";
import { detectPixKey } from "./br/pix.js";
import { REGIONS } from "./br/regions.js";

export const CHECK_TYPES = ["cpf", "cnpj", "cep", "phone", "pix-key", "pix-code"] as const;
export type CheckType = (typeof CHECK_TYPES)[number];

export interface CheckResult {
  type: CheckType | "unknown";
  valid: boolean;
  detail?: string;
}

const orList = (items: readonly string[]) =>
  items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} or ${items.at(-1)}`;

function brl(minor: number): string {
  const units = Math.floor(minor / 100).toLocaleString("pt-BR");
  return `R$ ${units},${String(minor % 100).padStart(2, "0")}`;
}

function checkCpf(value: string): CheckResult {
  const cpf = normalizeDocument(value);
  if (!/^\d{11}$/.test(cpf)) return { type: "cpf", valid: false, detail: "a CPF has 11 digits" };
  if (/^(\d)\1{10}$/.test(cpf)) return { type: "cpf", valid: false, detail: "repeated digits are never issued" };
  if (!isValidCpf(cpf)) return { type: "cpf", valid: false, detail: "check digits do not match" };
  return { type: "cpf", valid: true, detail: `issued in ${orList(cpfUfs(cpf))}` };
}

function checkCnpj(value: string): CheckResult {
  const cnpj = normalizeDocument(value);
  if (!/^[0-9A-Z]{12}\d{2}$/.test(cnpj)) {
    return { type: "cnpj", valid: false, detail: "a CNPJ has 12 letters or digits followed by 2 check digits" };
  }
  if (!isValidCnpj(cnpj)) return { type: "cnpj", valid: false, detail: "check digits do not match" };
  return { type: "cnpj", valid: true, detail: /[A-Z]/.test(cnpj) ? "alphanumeric" : "numeric" };
}

function checkCep(value: string): CheckResult {
  if (!/^\d{5}-?\d{3}$/.test(value)) return { type: "cep", valid: false, detail: "a CEP is 8 digits, 00000-000" };
  const uf = ufForCep(value);
  return uf ? { type: "cep", valid: true, detail: uf } : { type: "cep", valid: false, detail: "no state uses this prefix" };
}

function checkPhone(value: string): CheckResult {
  if (!isValidPhone(value)) return { type: "phone", valid: false, detail: "not a Brazilian phone number" };
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("55") && digits.length >= 12) digits = digits.slice(2);
  const ddd = Number(digits.slice(0, 2));
  return { type: "phone", valid: true, detail: REGIONS.find((r) => r.ddds.includes(ddd))?.uf ?? "" };
}

function checkPixKey(value: string): CheckResult {
  const type = detectPixKey(value);
  return type
    ? { type: "pix-key", valid: true, detail: type }
    : { type: "pix-key", valid: false, detail: "not a CPF, CNPJ, e-mail, +55 phone or random (UUID) key" };
}

function checkPixCode(value: string): CheckResult {
  try {
    const code = parseBrCode(value);
    const amount = code.amountMinor === undefined ? "open amount" : brl(code.amountMinor);
    return { type: "pix-code", valid: true, detail: `key ${code.key}, ${amount}, ${code.name}, ${code.city}` };
  } catch (e) {
    if (e instanceof BrCodeError) return { type: "pix-code", valid: false, detail: e.message };
    throw e;
  }
}

const CHECKERS: Record<CheckType, (value: string) => CheckResult> = {
  cpf: checkCpf,
  cnpj: checkCnpj,
  cep: checkCep,
  phone: checkPhone,
  "pix-key": checkPixKey,
  "pix-code": checkPixCode,
};

/** Which check applies to a value nobody labelled, by its shape. */
function guess(value: string): CheckType | undefined {
  const doc = normalizeDocument(value);
  const digits = value.replace(/\D/g, "");
  if (value.startsWith("000201")) return "pix-code";
  if (value.includes("@") || /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)) return "pix-key";
  if (/^\d{5}-?\d{3}$/.test(value)) return "cep";
  if (/^[0-9A-Z]{14}$/.test(doc) && /^[\d.\-/\sA-Za-z]+$/.test(value)) return "cnpj";
  if (/^[+(]/.test(value)) return "phone";
  if (/^\d{11}$/.test(doc)) return isValidCpf(doc) || !isValidPhone(value) ? "cpf" : "phone";
  if (/^[\d\s()-]+$/.test(value) && (digits.length === 10 || ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")))) {
    return "phone";
  }
  return undefined;
}

export function checkValue(value: string, as?: CheckType): CheckResult {
  const trimmed = value.trim();
  const type = as ?? guess(trimmed);
  if (!type) return { type: "unknown", valid: false, detail: "not a CPF, CNPJ, CEP, phone, Pix key or Pix code" };
  return CHECKERS[type](trimmed);
}
