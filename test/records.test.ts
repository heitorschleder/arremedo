import { describe, expect, it } from "vitest";
import { createRandom } from "../src/random.js";
import { generateCompany, generatePerson } from "../src/records.js";
import { render } from "../src/output.js";
import { isValidCpf } from "../src/br/cpf.js";
import { isValidCnpj } from "../src/br/cnpj.js";
import { ufForCep } from "../src/br/address.js";
import { isValidPhone } from "../src/br/phone.js";
import { detectPixKey } from "../src/br/pix.js";

const today = new Date("2026-11-30T12:00:00Z");

describe("person", () => {
  it("keeps CPF region, phone and address in the same state", () => {
    const { random } = createRandom("person-pe");
    for (let i = 0; i < 50; i++) {
      const p = generatePerson(random, { uf: "PE", masked: false, today });
      expect(p.address.uf).toBe("PE");
      expect(ufForCep(p.address.cep)).toBe("PE");
      expect(p.cpf[8]).toBe("4");
      expect(isValidCpf(p.cpf)).toBe(true);
      expect(p.phone).toMatch(/^\+55 (81|87) 9/);
    }
  });

  it("is an adult under 81 on the reference date", () => {
    const { random } = createRandom("age");
    for (let i = 0; i < 500; i++) {
      const p = generatePerson(random, { masked: false, today });
      expect(p.birthDate >= "1945-12-01").toBe(true);
      expect(p.birthDate <= "2008-11-30").toBe(true);
    }
  });

  it("uses an ASCII e-mail on a reserved domain and a Pix key that is the person's own", () => {
    const { random } = createRandom("pix-owner");
    for (let i = 0; i < 100; i++) {
      const p = generatePerson(random, { masked: false, today });
      expect(p.email).toMatch(/^[a-z0-9.]+@example\.(com|net|org)$/);
      expect(isValidPhone(p.phone)).toBe(true);
      expect(detectPixKey(p.pixKey.key)).toBe(p.pixKey.type);
      const own = { cpf: p.cpf, email: p.email, phone: p.phone.replace(/[\s-]/g, "") }[p.pixKey.type as string];
      if (p.pixKey.type !== "random") expect(p.pixKey.key).toBe(own);
    }
  });

  it("formats the CPF when masked", () => {
    const { random } = createRandom("masked");
    expect(generatePerson(random, { masked: true, today }).cpf).toMatch(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/);
  });
});

describe("company", () => {
  it("has a valid CNPJ, a landline and a reserved e-mail domain", () => {
    const { random } = createRandom("company");
    for (let i = 0; i < 100; i++) {
      const c = generateCompany(random, { masked: false, uf: "SC" });
      expect(isValidCnpj(c.cnpj)).toBe(true);
      expect(c.legalName).toMatch(/ Ltda$/);
      expect(c.phone).toMatch(/^\+55 4[789] [2-5]/);
      expect(c.email).toMatch(/@example\.(com|net|org)$/);
      expect(c.address.uf).toBe("SC");
    }
  });

  it("can use the alphanumeric CNPJ, masked", () => {
    const { random } = createRandom("company-alpha");
    const c = generateCompany(random, { masked: true, alphanumeric: true });
    expect(c.cnpj).toMatch(/^[0-9A-Z]{2}\.[0-9A-Z]{3}\.[0-9A-Z]{3}\/[0-9A-Z]{4}-\d{2}$/);
  });
});

describe("render", () => {
  it("writes one value per line as text", () => {
    expect(render(["a", "b"], "text")).toBe("a\nb\n");
    expect(render([{ a: 1 }], "text")).toBe('{"a":1}\n');
  });

  it("writes JSON and NDJSON that parse back", () => {
    const rows = [{ a: 1 }, { a: 2 }];
    expect(JSON.parse(render(rows, "json"))).toEqual(rows);
    const lines = render(rows, "ndjson").trimEnd().split("\n");
    expect(lines.map((l) => JSON.parse(l))).toEqual(rows);
  });

  it("quotes CSV fields per RFC 4180 and flattens nested objects", () => {
    expect(render([{ a: 'x,"y"', b: { c: "1\n2" } }], "csv")).toBe('a,b.c\r\n"x,""y""","1\n2"\r\n');
  });

  it("leaves a missing CSV field empty and names a scalar column", () => {
    expect(render([{ a: "1", b: "2" }, { a: "3" }], "csv")).toBe("a,b\r\n1,2\r\n3,\r\n");
    expect(render(["x", "y"], "csv")).toBe("value\r\nx\r\ny\r\n");
  });
});
