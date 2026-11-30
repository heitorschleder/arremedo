import type { Uf } from "./uf.js";

export interface Region {
  uf: Uf;
  name: string;
  /** Ranges of 5-digit CEP prefixes assigned to the state (Correios public table). */
  cep: readonly (readonly [number, number])[];
  /** Area codes (DDD) in use in the state. */
  ddds: readonly number[];
  /** Real municipalities, capital first. */
  cities: readonly string[];
}

const span = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export const REGIONS: readonly Region[] = [
  { uf: "AC", name: "Acre", cep: [[69900, 69999]], ddds: [68], cities: ["Rio Branco", "Cruzeiro do Sul", "Sena Madureira"] },
  { uf: "AL", name: "Alagoas", cep: [[57000, 57999]], ddds: [82], cities: ["Maceió", "Arapiraca", "Palmeira dos Índios"] },
  { uf: "AP", name: "Amapá", cep: [[68900, 68999]], ddds: [96], cities: ["Macapá", "Santana", "Laranjal do Jari"] },
  { uf: "AM", name: "Amazonas", cep: [[69000, 69299], [69400, 69899]], ddds: [92, 97], cities: ["Manaus", "Parintins", "Itacoatiara"] },
  { uf: "BA", name: "Bahia", cep: [[40000, 48999]], ddds: [71, 73, 74, 75, 77], cities: ["Salvador", "Feira de Santana", "Vitória da Conquista"] },
  { uf: "CE", name: "Ceará", cep: [[60000, 63999]], ddds: [85, 88], cities: ["Fortaleza", "Caucaia", "Juazeiro do Norte"] },
  // The Federal District has a single municipality.
  { uf: "DF", name: "Distrito Federal", cep: [[70000, 72799], [73000, 73699]], ddds: [61], cities: ["Brasília"] },
  { uf: "ES", name: "Espírito Santo", cep: [[29000, 29999]], ddds: [27, 28], cities: ["Vitória", "Vila Velha", "Serra"] },
  { uf: "GO", name: "Goiás", cep: [[72800, 72999], [73700, 76799]], ddds: [62, 64], cities: ["Goiânia", "Anápolis", "Aparecida de Goiânia"] },
  { uf: "MA", name: "Maranhão", cep: [[65000, 65999]], ddds: [98, 99], cities: ["São Luís", "Imperatriz", "Caxias"] },
  { uf: "MT", name: "Mato Grosso", cep: [[78000, 78899]], ddds: [65, 66], cities: ["Cuiabá", "Várzea Grande", "Rondonópolis"] },
  { uf: "MS", name: "Mato Grosso do Sul", cep: [[79000, 79999]], ddds: [67], cities: ["Campo Grande", "Dourados", "Três Lagoas"] },
  { uf: "MG", name: "Minas Gerais", cep: [[30000, 39999]], ddds: [31, 32, 33, 34, 35, 37, 38], cities: ["Belo Horizonte", "Uberlândia", "Juiz de Fora"] },
  { uf: "PA", name: "Pará", cep: [[66000, 68899]], ddds: [91, 93, 94], cities: ["Belém", "Ananindeua", "Santarém"] },
  { uf: "PB", name: "Paraíba", cep: [[58000, 58999]], ddds: [83], cities: ["João Pessoa", "Campina Grande", "Patos"] },
  { uf: "PR", name: "Paraná", cep: [[80000, 87999]], ddds: span(41, 46), cities: ["Curitiba", "Londrina", "Maringá"] },
  { uf: "PE", name: "Pernambuco", cep: [[50000, 56999]], ddds: [81, 87], cities: ["Recife", "Jaboatão dos Guararapes", "Caruaru"] },
  { uf: "PI", name: "Piauí", cep: [[64000, 64999]], ddds: [86, 89], cities: ["Teresina", "Parnaíba", "Picos"] },
  { uf: "RJ", name: "Rio de Janeiro", cep: [[20000, 28999]], ddds: [21, 22, 24], cities: ["Rio de Janeiro", "Niterói", "Petrópolis"] },
  { uf: "RN", name: "Rio Grande do Norte", cep: [[59000, 59999]], ddds: [84], cities: ["Natal", "Mossoró", "Parnamirim"] },
  { uf: "RS", name: "Rio Grande do Sul", cep: [[90000, 99999]], ddds: [51, 53, 54, 55], cities: ["Porto Alegre", "Caxias do Sul", "Pelotas"] },
  { uf: "RO", name: "Rondônia", cep: [[76800, 76999], [78900, 78999]], ddds: [69], cities: ["Porto Velho", "Ji-Paraná", "Ariquemes"] },
  { uf: "RR", name: "Roraima", cep: [[69300, 69399]], ddds: [95], cities: ["Boa Vista", "Rorainópolis", "Caracaraí"] },
  { uf: "SC", name: "Santa Catarina", cep: [[88000, 89999]], ddds: [47, 48, 49], cities: ["Florianópolis", "Joinville", "Blumenau"] },
  { uf: "SP", name: "São Paulo", cep: [[1000, 19999]], ddds: span(11, 19), cities: ["São Paulo", "Campinas", "Ribeirão Preto"] },
  { uf: "SE", name: "Sergipe", cep: [[49000, 49999]], ddds: [79], cities: ["Aracaju", "Nossa Senhora do Socorro", "Lagarto"] },
  { uf: "TO", name: "Tocantins", cep: [[77000, 77999]], ddds: [63], cities: ["Palmas", "Araguaína", "Gurupi"] },
];

export function regionOf(uf: Uf): Region {
  const region = REGIONS.find((r) => r.uf === uf);
  if (!region) throw new RangeError(`unknown state ${uf}`);
  return region;
}

export const ALL_DDDS: ReadonlySet<number> = new Set(REGIONS.flatMap((r) => r.ddds));
