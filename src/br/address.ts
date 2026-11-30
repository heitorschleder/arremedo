import type { Random } from "../random.js";
import { REGIONS, regionOf } from "./regions.js";
import type { Uf } from "./uf.js";

export interface Address {
  street: string;
  number: string;
  complement?: string;
  district: string;
  city: string;
  uf: Uf;
  /** 00000-000; its prefix belongs to `uf`, though not necessarily to `city`. */
  cep: string;
}

const STREET_TYPES = ["Rua", "Rua", "Rua", "Avenida", "Travessa", "Alameda"] as const;
const STREET_NAMES = [
  "das Acácias", "dos Ipês", "das Palmeiras", "das Flores", "da Paz", "do Comércio", "da Matriz",
  "Sete de Setembro", "Quinze de Novembro", "Tiradentes", "São João", "Santa Luzia", "Primavera",
  "dos Andradas", "do Sol", "Boa Esperança", "das Laranjeiras", "do Rosário", "da Estação", "Bela Vista",
] as const;
const DISTRICTS = [
  "Centro", "Jardim América", "Vila Nova", "Boa Vista", "Santa Cruz", "São José", "Bela Vista",
  "Jardim das Flores", "Alto da Colina", "Parque Industrial", "Vila Esperança", "Cidade Nova",
] as const;
const COMPLEMENTS = ["Apto 12", "Apto 304", "Casa 2", "Bloco B", "Sala 5", "Fundos"] as const;

export function generateAddress(random: Random, opts: { uf?: Uf } = {}): Address {
  const region = opts.uf ? regionOf(opts.uf) : random.pick(REGIONS);
  const [from, to] = random.pick(region.cep);
  const prefix = String(random.int(from, to)).padStart(5, "0");
  const address: Address = {
    street: `${random.pick(STREET_TYPES)} ${random.pick(STREET_NAMES)}`,
    number: String(random.int(1, 3999)),
    district: random.pick(DISTRICTS),
    city: random.pick(region.cities),
    uf: region.uf,
    cep: `${prefix}-${random.digits(3)}`,
  };
  if (random.int(1, 3) === 1) address.complement = random.pick(COMPLEMENTS);
  return address;
}

/** 8 digits, optionally written 00000-000, 00.000-000 or 00000 000. */
export const CEP_SHAPE = /^\d{2}\.?\d{3}[-\s]?\d{3}$/;

/** The state a CEP belongs to, by its prefix; undefined for a malformed or unassigned CEP. */
export function ufForCep(cep: string): Uf | undefined {
  if (!CEP_SHAPE.test(cep.trim())) return undefined;
  const digits = cep.replace(/\D/g, "");
  const prefix = Number(digits.slice(0, 5));
  return REGIONS.find((r) => r.cep.some(([from, to]) => prefix >= from && prefix <= to))?.uf;
}
