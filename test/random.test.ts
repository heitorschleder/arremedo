import { describe, expect, it } from "vitest";
import { createRandom } from "../src/random.js";

const sample = (seed: string) => {
  const { random } = createRandom(seed);
  return Array.from({ length: 10 }, () => random.next());
};

describe("createRandom", () => {
  it("repeats the sequence for the same seed", () => {
    expect(sample("abc")).toEqual(sample("abc"));
  });

  it("gives different sequences for different seeds", () => {
    expect(sample("abc")).not.toEqual(sample("abd"));
  });

  it("stays within [0, 1)", () => {
    const { random } = createRandom("range");
    for (let i = 0; i < 10_000; i++) {
      const v = random.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("draws every face of int(1, 6) about evenly", () => {
    const { random } = createRandom("dice");
    const counts = new Map<number, number>();
    for (let i = 0; i < 6000; i++) {
      const face = random.int(1, 6);
      counts.set(face, (counts.get(face) ?? 0) + 1);
    }
    expect([...counts.keys()].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    for (const count of counts.values()) {
      expect(count).toBeGreaterThanOrEqual(800);
      expect(count).toBeLessThanOrEqual(1200);
    }
  });

  it("produces version 4 UUIDs", () => {
    const { random } = createRandom("uuid");
    for (let i = 0; i < 100; i++) {
      expect(random.uuid()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    }
  });

  it("picks from a list and builds digit strings", () => {
    const { random } = createRandom("pick");
    expect(["a", "b"]).toContain(random.pick(["a", "b"]));
    expect(random.digits(11)).toMatch(/^\d{11}$/);
  });

  it("returns a replayable seed when none is given", () => {
    const first = createRandom();
    expect(first.seed).toMatch(/^[0-9a-f]{16}$/);
    const a = Array.from({ length: 5 }, () => first.random.next());
    const replay = createRandom(first.seed);
    expect(Array.from({ length: 5 }, () => replay.random.next())).toEqual(a);
  });

  it("keeps the algorithm stable across Node versions", () => {
    expect(createRandom("arremedo").random.digits(11)).toBe("25607236707");
  });
});
