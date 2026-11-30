/** Strips the separators people type in CPFs and CNPJs (dots, slash, dash, spaces) and upper-cases letters. */
export function normalizeDocument(value: string): string {
  return value.replace(/[.\-/\s]/g, "").toUpperCase();
}

/** Mod-11 check digit used by both CPF and CNPJ: remainder below 2 gives 0, otherwise 11 minus it. */
export function mod11Digit(values: readonly number[], weights: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += (values[i] as number) * (weights[i] as number);
  const remainder = sum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}
