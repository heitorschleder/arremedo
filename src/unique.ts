export class ExhaustedError extends Error {
  constructor(wanted: number, got: number) {
    super(`could only generate ${got} distinct values of the ${wanted} asked for; relax the options or ask for fewer`);
    this.name = "ExhaustedError";
  }
}

/**
 * Calls `generate` until it has `count` distinct values. Gives up after `maxMisses` collisions in a
 * row, which only happens when the options leave too small a space (e.g. a fixed value).
 */
export function unique<T>(generate: () => T, count: number, maxMisses = 1000): T[] {
  const seen = new Set<T>();
  let misses = 0;
  while (seen.size < count) {
    const value = generate();
    if (seen.has(value)) {
      if (++misses >= maxMisses) throw new ExhaustedError(count, seen.size);
    } else {
      seen.add(value);
      misses = 0;
    }
  }
  return [...seen];
}
