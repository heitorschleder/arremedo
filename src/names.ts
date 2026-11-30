import type { Random } from "./random.js";

/** Common Brazilian given names and surnames; combinations are not meant to point at anyone. */
export const GIVEN_NAMES = [
  "Ana", "Maria", "Juliana", "Fernanda", "Camila", "Beatriz", "Larissa", "Patrícia", "Aline", "Letícia",
  "Gabriela", "Mariana", "Luíza", "Helena", "Vitória", "Isabela", "Débora", "Simone", "Renata", "Cláudia",
  "João", "José", "Carlos", "Paulo", "Lucas", "Mateus", "Rafael", "Gustavo", "Felipe", "Bruno",
  "Thiago", "Rodrigo", "André", "Marcelo", "Eduardo", "Gabriel", "Vinícius", "Leonardo", "Sérgio", "Antônio",
] as const;

export const SURNAMES = [
  "Silva", "Santos", "Oliveira", "Souza", "Rodrigues", "Ferreira", "Alves", "Pereira", "Lima", "Gomes",
  "Costa", "Ribeiro", "Martins", "Carvalho", "Almeida", "Lopes", "Soares", "Fernandes", "Vieira", "Barbosa",
  "Rocha", "Dias", "Nascimento", "Andrade", "Moreira", "Nunes", "Marques", "Machado", "Mendes", "Freitas",
  "Cardoso", "Ramos", "Gonçalves", "Santana", "Teixeira", "Araújo", "Pinto", "Correia", "Cavalcanti", "Moura",
] as const;

/** RFC 2606 reserved domains: mail to them can never reach a real inbox. */
export const EMAIL_DOMAINS = ["example.com", "example.net", "example.org"] as const;

/** Removes diacritics (é → e, ç → c), keeping everything else. */
export function stripAccents(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "");
}

/** given.surname plus two digits, ASCII lower case, on a reserved domain. */
export function generateEmail(random: Random, given = random.pick(GIVEN_NAMES), surname = random.pick(SURNAMES)): string {
  const local = stripAccents(`${given}.${surname}`).toLowerCase().replace(/[^a-z0-9.]/g, "");
  return `${local}${random.digits(2)}@${random.pick(EMAIL_DOMAINS)}`;
}
