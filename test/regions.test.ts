import { describe, expect, it } from "vitest";
import { createRandom } from "../src/random.js";
import { REGIONS, regionOf } from "../src/br/regions.js";
import { generateAddress, ufForCep } from "../src/br/address.js";
import { generatePhone, isValidPhone } from "../src/br/phone.js";
import { UFS } from "../src/br/uf.js";

describe("regions", () => {
  it("has one entry per state", () => {
    expect(REGIONS.map((r) => r.uf).sort()).toEqual([...UFS].sort());
  });

  it("covers every CEP prefix from 01000 to 99999 exactly once", () => {
    const ranges = REGIONS.flatMap((r) => r.cep).sort((a, b) => a[0] - b[0]);
    expect(ranges[0]?.[0]).toBe(1000);
    expect(ranges.at(-1)?.[1]).toBe(99999);
    for (let i = 1; i < ranges.length; i++) {
      expect(ranges[i]?.[0]).toBe((ranges[i - 1]?.[1] ?? 0) + 1);
    }
  });

  it("gives every state at least one city and one DDD", () => {
    for (const r of REGIONS) {
      expect(r.cities.length).toBeGreaterThan(0);
      expect(r.ddds.length).toBeGreaterThan(0);
    }
  });
});

describe("addresses", () => {
  it("keeps the CEP inside the address's state", () => {
    const { random } = createRandom("address");
    for (let i = 0; i < 1000; i++) {
      const address = generateAddress(random);
      expect(address.cep).toMatch(/^\d{5}-\d{3}$/);
      expect(ufForCep(address.cep)).toBe(address.uf);
      expect(regionOf(address.uf).cities).toContain(address.city);
    }
  });

  it("honours a requested state", () => {
    const { random } = createRandom("address-ba");
    const address = generateAddress(random, { uf: "BA" });
    expect(address.uf).toBe("BA");
    expect(regionOf("BA").cities).toContain(address.city);
  });

  it("finds the state for a CEP, with or without the dash", () => {
    expect(ufForCep("01310-100")).toBe("SP");
    expect(ufForCep("70040010")).toBe("DF");
    expect(ufForCep("69301-000")).toBe("RR");
    expect(ufForCep("00999-000")).toBeUndefined();
    expect(ufForCep("0131010")).toBeUndefined();
  });
});

describe("phones", () => {
  it("uses the state's area codes", () => {
    const { random } = createRandom("phone");
    for (let i = 0; i < 100; i++) {
      const phone = generatePhone(random, { uf: "RJ" });
      expect(phone).toMatch(/^\+55 (21|22|24) 9\d{4}-\d{4}$/);
      expect(isValidPhone(phone)).toBe(true);
    }
  });

  it("generates landlines and a fixed area code", () => {
    const { random } = createRandom("landline");
    for (let i = 0; i < 100; i++) {
      const phone = generatePhone(random, { ddd: 61, landline: true });
      expect(phone).toMatch(/^\+55 61 [2-5]\d{3}-\d{4}$/);
      expect(isValidPhone(phone)).toBe(true);
    }
  });

  it("refuses an area code that does not exist", () => {
    const { random } = createRandom("bad");
    expect(() => generatePhone(random, { ddd: 20 })).toThrow(RangeError);
  });

  it("validates the common ways of writing a number", () => {
    expect(isValidPhone("+55 11 98765-4321")).toBe(true);
    expect(isValidPhone("(11) 98765-4321")).toBe(true);
    expect(isValidPhone("+5511987654321")).toBe(true);
    expect(isValidPhone("+55 11 3456-7890")).toBe(true);
    expect(isValidPhone("55 98765-4321")).toBe(true); // DDD 55 (RS), mobile
  });

  it("rejects unknown area codes and impossible prefixes", () => {
    expect(isValidPhone("+55 20 98765-4321")).toBe(false);
    expect(isValidPhone("+55 11 88765-4321")).toBe(false);
    expect(isValidPhone("+55 11 7456-7890")).toBe(false);
    expect(isValidPhone("+1 415 555 0100")).toBe(false);
  });
});
