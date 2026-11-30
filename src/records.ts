import type { Random } from "./random.js";
import { generateAddress, type Address } from "./br/address.js";
import { formatCnpj, generateCnpj } from "./br/cnpj.js";
import { formatCpf, generateCpf } from "./br/cpf.js";
import { generatePhone } from "./br/phone.js";
import type { PixKeyType } from "./br/pix.js";
import { UFS, type Uf } from "./br/uf.js";
import { EMAIL_DOMAINS, generateEmail, GIVEN_NAMES, stripAccents, SURNAMES } from "./names.js";

export interface Person {
  name: string;
  cpf: string;
  /** YYYY-MM-DD; 18 to 80 years old on the reference date. */
  birthDate: string;
  email: string;
  phone: string;
  address: Address;
  /** One of the person's own identifiers registered as a Pix key, or a random key. */
  pixKey: { type: PixKeyType; key: string };
}

export interface Company {
  legalName: string;
  tradeName: string;
  cnpj: string;
  email: string;
  phone: string;
  address: Address;
}

const DAY_MS = 86_400_000;

function yearsBefore(date: Date, years: number): Date {
  return new Date(Date.UTC(date.getUTCFullYear() - years, date.getUTCMonth(), date.getUTCDate()));
}

/** A person whose CPF region, phone area code and address all belong to one state. */
export function generatePerson(random: Random, opts: { uf?: Uf; masked: boolean; today: Date }): Person {
  const uf = opts.uf ?? random.pick(UFS);
  const given = random.pick(GIVEN_NAMES);
  const middle = random.pick(SURNAMES);
  const last = random.pick(SURNAMES.filter((s) => s !== middle));
  const cpf = generateCpf(random, { uf });
  const email = generateEmail(random, given, last);
  const phone = generatePhone(random, { uf });

  // Born the day after their 81st birthday at the earliest, on their 18th birthday at the latest.
  const earliest = yearsBefore(opts.today, 81).getTime() + DAY_MS;
  const latest = yearsBefore(opts.today, 18).getTime();
  const birth = new Date(earliest + random.int(0, Math.round((latest - earliest) / DAY_MS)) * DAY_MS);

  const pixType = random.pick(["cpf", "email", "phone", "random"] as const);
  const pixKey = {
    cpf: () => cpf,
    email: () => email,
    phone: () => phone.replace(/[\s-]/g, ""),
    random: () => random.uuid(),
  }[pixType]();

  return {
    name: `${given} ${middle} ${last}`,
    cpf: opts.masked ? formatCpf(cpf) : cpf,
    birthDate: birth.toISOString().slice(0, 10),
    email,
    phone,
    address: generateAddress(random, { uf }),
    pixKey: { type: pixType, key: pixKey },
  };
}

/** Line of business: the words in the legal name and the shop-front word in the trade name. */
const ACTIVITIES = [
  ["Comércio de Alimentos", "Mercearia"],
  ["Serviços de Informática", "Tech"],
  ["Transportes", "Expresso"],
  ["Materiais de Construção", "Construmais"],
  ["Distribuidora de Bebidas", "Bebidas"],
  ["Confecções", "Modas"],
  ["Papelaria", "Papelaria"],
  ["Comércio de Autopeças", "Autopeças"],
  ["Padaria e Confeitaria", "Padaria"],
  ["Serviços de Limpeza", "Limpeza"],
] as const;

export function generateCompany(random: Random, opts: { uf?: Uf; masked: boolean; alphanumeric?: boolean }): Company {
  const uf = opts.uf ?? random.pick(UFS);
  const surname = random.pick(SURNAMES);
  const [activity, shop] = random.pick(ACTIVITIES);
  const cnpj = generateCnpj(random, { alphanumeric: opts.alphanumeric ?? false });
  const slug = stripAccents(surname).toLowerCase();
  return {
    legalName: `${surname} ${activity} Ltda`,
    tradeName: `${shop} ${surname}`,
    cnpj: opts.masked ? formatCnpj(cnpj) : cnpj,
    email: `contato.${slug}${random.digits(2)}@${random.pick(EMAIL_DOMAINS)}`,
    phone: generatePhone(random, { uf, landline: true }),
    address: generateAddress(random, { uf }),
  };
}
