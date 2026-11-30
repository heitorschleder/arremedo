import type { Random } from "../random.js";
import { generateEmail } from "../names.js";
import { generateCnpj, isValidCnpj } from "./cnpj.js";
import { generateCpf, isValidCpf } from "./cpf.js";
import { normalizeDocument } from "./document.js";
import { generatePhone, isValidPhone } from "./phone.js";

export const PIX_KEY_TYPES = ["cpf", "cnpj", "email", "phone", "random"] as const;
export type PixKeyType = (typeof PIX_KEY_TYPES)[number];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * A key in the form the Pix directory stores it: CPF/CNPJ as bare characters, phone as
 * +55 and digits, e-mail in lower case, random key (EVP) as a v4 UUID.
 */
export function generatePixKey(random: Random, type: PixKeyType): string {
  switch (type) {
    case "cpf":
      return generateCpf(random);
    case "cnpj":
      return generateCnpj(random);
    case "email":
      return generateEmail(random);
    case "phone":
      return generatePhone(random).replace(/[\s-]/g, "");
    case "random":
      return random.uuid();
  }
}

/** The key's type, by shape; CPF and CNPJ must also have valid check digits. */
export function detectPixKey(value: string): PixKeyType | undefined {
  const key = value.trim();
  if (EMAIL.test(key)) return "email";
  if (UUID.test(key)) return "random";
  if (/^\+55\d{10,11}$/.test(key)) return isValidPhone(key) ? "phone" : undefined;
  const doc = normalizeDocument(key);
  if (doc.length === 11 && isValidCpf(doc)) return "cpf";
  if (doc.length === 14 && isValidCnpj(doc)) return "cnpj";
  return undefined;
}
