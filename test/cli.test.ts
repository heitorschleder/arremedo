import { describe, expect, it } from "vitest";
import { main } from "../src/main.js";
import { isValidCpf } from "../src/br/cpf.js";
import { isValidCnpj } from "../src/br/cnpj.js";
import { parseBrCode } from "../src/br/brcode.js";

function run(...argv: string[]) {
  let out = "";
  let err = "";
  const code = main(argv, { out: (s) => (out += s), err: (s) => (err += s), today: new Date("2026-11-30T12:00:00Z") });
  return { code, out, err };
}

describe("generation commands", () => {
  it("repeats output for the same seed", () => {
    const a = run("cpf", "--seed", "x", "-n", "3");
    const b = run("cpf", "--seed", "x", "-n", "3");
    expect(a.code).toBe(0);
    expect(a.out).toBe(b.out);
    const lines = a.out.trimEnd().split("\n");
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(isValidCpf(l)).toBe(true);
    expect(a.err).toBe("");
  });

  it("prints the seed on stderr when none is given, so the run can be replayed", () => {
    const first = run("cnpj", "-n", "2");
    const seed = /^seed: ([0-9a-f]{16})\n$/.exec(first.err)?.[1];
    expect(seed).toBeDefined();
    expect(run("cnpj", "-n", "2", "--seed", seed ?? "").out).toBe(first.out);
  });

  it("masks documents on request", () => {
    expect(run("cpf", "--seed", "m", "--masked").out).toMatch(/^\d{3}\.\d{3}\.\d{3}-\d{2}\n$/);
    const alpha = run("cnpj", "--seed", "m", "--alpha", "--masked").out.trim();
    expect(alpha).toMatch(/^[0-9A-Z]{2}\.[0-9A-Z]{3}\.[0-9A-Z]{3}\/[0-9A-Z]{4}-\d{2}$/);
    expect(isValidCnpj(alpha)).toBe(true);
  });

  it("generates every scalar kind", () => {
    expect(run("cep", "--seed", "s", "--uf", "rs").out).toMatch(/^9\d{4}-\d{3}\n$/);
    expect(run("phone", "--seed", "s", "--ddd", "11", "--landline").out).toMatch(/^\+55 11 [2-5]\d{3}-\d{4}\n$/);
    expect(run("pix-key", "--seed", "s", "--type", "email").out).toMatch(/@example\.(com|net|org)\n$/);
    expect(run("pix-key", "--seed", "s").out).toMatch(/^[0-9a-f-]{36}\n$/);
  });

  it("builds a BR Code from the options and parses back", () => {
    const { code, out } = run("pix-code", "--seed", "p", "--key", "user@example.com", "--amount", "12,50", "--name", "Ana", "--city", "Recife", "--txid", "PED1");
    expect(code).toBe(0);
    expect(parseBrCode(out.trim())).toEqual({ key: "user@example.com", name: "ANA", city: "RECIFE", amountMinor: 1250, txid: "PED1" });
  });

  it("writes records as JSON by default and as CSV on request", () => {
    const json = JSON.parse(run("person", "--seed", "r", "-n", "2").out) as { cpf: string }[];
    expect(json).toHaveLength(2);
    const csv = run("company", "--seed", "r", "-n", "2", "--format", "csv").out.split("\r\n");
    expect(csv[0]).toContain("address.cep");
    expect(csv).toHaveLength(4); // header, two rows, trailing empty
  });

  it("gives distinct values within a run", () => {
    const lines = run("cpf", "--seed", "u", "-n", "2000", "--uf", "SP").out.trimEnd().split("\n");
    expect(new Set(lines).size).toBe(2000);
  });

  it("keeps a person stable for a seed and a reference date", () => {
    const a = run("person", "--seed", "arremedo", "--date", "2026-11-30").out;
    expect(a).toMatchSnapshot();
    expect(JSON.parse(a)[0].birthDate >= "1945-12-01").toBe(true);
  });
});

describe("usage errors", () => {
  it.each([
    [["cpf", "--uf", "ZZ"], "--uf"],
    [["cpf", "-n", "0"], "--count"],
    [["cpf", "-n", "abc"], "--count"],
    [["cpf", "-n", "100001"], "--count"],
    [["cpf", "--format", "xml"], "--format"],
    [["phone", "--ddd", "20"], "20"],
    [["pix-code", "--amount", "12.345"], "--amount"],
    [["pix-key", "--type", "iban"], "--type"],
    [["cnpj", "--branch", "0"], "--branch"],
    [["person", "--date", "30/11/2026"], "--date"],
    [["cpf", "--bogus"], "bogus"],
    [["frobnicate"], "frobnicate"],
    [[], "command"],
  ])("%j exits 2 naming %s", (argv, needle) => {
    const { code, err, out } = run(...argv);
    expect(code).toBe(2);
    expect(out).toBe("");
    expect(err).toMatch(/^arremedo: /);
    expect(err).toContain(needle);
  });
});

describe("check", () => {
  it("accepts a valid alphanumeric CNPJ", () => {
    expect(run("check", "12.ABC.345/01DE-35")).toMatchObject({ code: 0, out: "cnpj valid (alphanumeric)\n" });
  });

  it("exits 1 for a CPF with a wrong check digit", () => {
    const r = run("check", "529.982.247-24");
    expect(r.code).toBe(1);
    expect(r.out).toBe("cpf invalid: check digits do not match\n");
  });

  it("says where a CPF was issued", () => {
    expect(run("check", "529.982.247-25").out).toBe("cpf valid (issued in ES or RJ)\n");
  });

  it("validates a generated BR Code and reports a tampered one", () => {
    const code = run("pix-code", "--seed", "c", "--amount", "10").out.trim();
    expect(run("check", code)).toMatchObject({ code: 0 });
    expect(run("check", code).out).toMatch(/^pix-code valid \(key .+, R\$ 10,00, .+\)\n$/);
    const bad = run("check", code.replace("10.00", "90.00"));
    expect(bad).toMatchObject({ code: 1, out: "pix-code invalid: CRC mismatch\n" });
  });

  it("recognises CEPs, phones and Pix keys", () => {
    expect(run("check", "01310-100").out).toBe("cep valid (SP)\n");
    expect(run("check", "+55 21 98765-4321").out).toBe("phone valid (RJ)\n");
    expect(run("check", "user@example.com").out).toBe("pix-key valid (email)\n");
  });

  it("can be told the type, and says when it cannot tell", () => {
    expect(run("check", "11987654321", "--as", "phone")).toMatchObject({ code: 0, out: "phone valid (SP)\n" });
    expect(run("check", "hello")).toMatchObject({ code: 1, out: "unknown invalid: not a CPF, CNPJ, CEP, phone, Pix key or Pix code\n" });
  });

  it("prints JSON on request", () => {
    expect(JSON.parse(run("check", "11.222.333/0001-81", "--format", "json").out)).toEqual({ type: "cnpj", valid: true, detail: "numeric" });
  });

  it("needs exactly one value", () => {
    expect(run("check").code).toBe(2);
  });
});

describe("help", () => {
  it("lists every command", () => {
    const { code, out } = run("help");
    expect(code).toBe(0);
    for (const cmd of ["cpf", "cnpj", "cep", "address", "phone", "pix-key", "pix-code", "person", "company", "check"]) {
      expect(out).toContain(`  ${cmd}`);
    }
    expect(run("--help").out).toBe(out);
  });
});

describe("check: CEP masks", () => {
  it.each(["01310 100", "01.310-100", "01310100"])("accepts %s", (cep) => {
    expect(run("check", cep)).toMatchObject({ code: 0, out: "cep valid (SP)\n" });
    expect(run("check", cep, "--as", "cep")).toMatchObject({ code: 0, out: "cep valid (SP)\n" });
  });
});
