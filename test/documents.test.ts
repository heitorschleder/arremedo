import { describe, expect, it } from "vitest";
import { createRandom } from "../src/random.js";
import { cpfUfs, formatCpf, generateCpf, isValidCpf } from "../src/br/cpf.js";
import { formatCnpj, generateCnpj, isValidCnpj } from "../src/br/cnpj.js";
import { ExhaustedError, unique } from "../src/unique.js";

describe("CPF", () => {
  it("accepts a CPF with correct check digits, masked or not", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("52998224725")).toBe(true);
    expect(isValidCpf(" 529 982 247 25 ")).toBe(true);
  });

  it("rejects wrong check digits, wrong length and letters", () => {
    expect(isValidCpf("529.982.247-24")).toBe(false);
    expect(isValidCpf("5299822472")).toBe(false);
    expect(isValidCpf("529982247255")).toBe(false);
    expect(isValidCpf("5299822472A")).toBe(false);
  });

  it("rejects the ten repeated-digit CPFs", () => {
    for (let d = 0; d <= 9; d++) expect(isValidCpf(String(d).repeat(11))).toBe(false);
  });

  it("generates valid CPFs", () => {
    const { random } = createRandom("cpf");
    for (let i = 0; i < 1000; i++) expect(isValidCpf(generateCpf(random))).toBe(true);
  });

  it("puts the state's fiscal region in the ninth digit", () => {
    const { random } = createRandom("cpf-uf");
    expect(generateCpf(random, { uf: "SP" })[8]).toBe("8");
    expect(generateCpf(random, { uf: "RS" })[8]).toBe("0");
    expect(generateCpf(random, { uf: "PE" })[8]).toBe("4");
    expect(cpfUfs("52998224725")).toEqual(["ES", "RJ"]);
  });

  it("formats with the usual mask", () => {
    expect(formatCpf("52998224725")).toBe("529.982.247-25");
  });
});

describe("CNPJ", () => {
  it("accepts a numeric CNPJ with correct check digits", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11222333000181")).toBe(true);
    expect(isValidCnpj("11.222.333/0001-82")).toBe(false);
  });

  it("accepts the alphanumeric CNPJ from the Receita Federal example, any case", () => {
    expect(isValidCnpj("12.ABC.345/01DE-35")).toBe(true);
    expect(isValidCnpj("12abc34501de35")).toBe(true);
    expect(isValidCnpj("12.ABC.345/01DE-36")).toBe(false);
  });

  it("rejects letters in the check digits, wrong length and repeated digits", () => {
    expect(isValidCnpj("12ABC34501DE3A")).toBe(false);
    expect(isValidCnpj("1122233300018")).toBe(false);
    expect(isValidCnpj("00000000000000")).toBe(false);
    expect(isValidCnpj("11.111.111/1111-11")).toBe(false);
  });

  it("generates numeric head-office CNPJs by default", () => {
    const { random } = createRandom("cnpj");
    for (let i = 0; i < 500; i++) {
      const cnpj = generateCnpj(random);
      expect(cnpj).toMatch(/^\d{8}0001\d{2}$/);
      expect(isValidCnpj(cnpj)).toBe(true);
    }
  });

  it("generates a given branch number", () => {
    const { random } = createRandom("branch");
    expect(generateCnpj(random, { branch: 12 }).slice(8, 12)).toBe("0012");
  });

  it("generates alphanumeric CNPJs with numeric check digits", () => {
    const { random } = createRandom("alpha");
    let withLetter = 0;
    for (let i = 0; i < 100; i++) {
      const cnpj = generateCnpj(random, { alphanumeric: true });
      expect(cnpj).toMatch(/^[0-9A-Z]{12}\d{2}$/);
      expect(isValidCnpj(cnpj)).toBe(true);
      if (/[A-Z]/.test(cnpj)) withLetter++;
    }
    expect(withLetter).toBeGreaterThan(0);
  });

  it("formats numeric and alphanumeric CNPJs", () => {
    expect(formatCnpj("11222333000181")).toBe("11.222.333/0001-81");
    expect(formatCnpj("12abc34501de35")).toBe("12.ABC.345/01DE-35");
  });
});

describe("unique", () => {
  it("returns n distinct values", () => {
    const { random } = createRandom("unique");
    const cpfs = unique(() => generateCpf(random), 5000);
    expect(new Set(cpfs).size).toBe(5000);
  });

  it("gives up with ExhaustedError when the space runs out", () => {
    expect(() => unique(() => "x", 2)).toThrow(ExhaustedError);
  });
});
