export class ExhaustedError extends Error {
  constructor(wanted: number, got: number) {
    super(`could only generate ${got} distinct values of the ${wanted} asked for; relax the options or ask for fewer`);
    this.name = "ExhaustedError";
  }
}

/**
 * Calls `generate` until it has `count` values with distinct keys (the value itself by default).
 * Gives up after `maxMisses` collisions in a row, which only happens when the options leave too
 * small a space (e.g. a fixed value).
 */
export function unique<T>(
  generate: () => T,
  count: number,
  opts: { key?: (value: T) => unknown; maxMisses?: number } = {},
): T[] {
  const key = opts.key ?? ((v: T) => v);
  const maxMisses = opts.maxMisses ?? 1000;
  const seen = new Set<unknown>();
  const values: T[] = [];
  let misses = 0;
  while (values.length < count) {
    const value = generate();
    const k = key(value);
    if (seen.has(k)) {
      if (++misses >= maxMisses) throw new ExhaustedError(count, values.length);
    } else {
      seen.add(k);
      values.push(value);
      misses = 0;
    }
  }
  return values;
}
