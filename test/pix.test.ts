import { describe, expect, it } from "vitest";
import { createRandom } from "../src/random.js";
import { detectPixKey, generatePixKey, PIX_KEY_TYPES } from "../src/br/pix.js";
import { BrCodeError, buildBrCode, crc16, parseBrCode } from "../src/br/brcode.js";

describe("Pix keys", () => {
  it("generates each key type in the shape the DICT stores", () => {
    const { random } = createRandom("pix");
    expect(generatePixKey(random, "cpf")).toMatch(/^\d{11}$/);
    expect(generatePixKey(random, "cnpj")).toMatch(/^\d{14}$/);
    expect(generatePixKey(random, "email")).toMatch(/^[a-z0-9.]+@example\.(com|net|org)$/);
    expect(generatePixKey(random, "phone")).toMatch(/^\+55\d{2}9\d{8}$/);
    expect(generatePixKey(random, "random")).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("detects every generated key as its own type", () => {
    const { random } = createRandom("pix-detect");
    for (const type of PIX_KEY_TYPES) {
      for (let i = 0; i < 100; i++) expect(detectPixKey(generatePixKey(random, type))).toBe(type);
    }
  });

  it("detects keys written by people and rejects lookalikes", () => {
    expect(detectPixKey("user@Example.com")).toBe("email");
    expect(detectPixKey("7D9F0335-8DCC-4054-9BF9-0DBD61D36906")).toBe("random");
    expect(detectPixKey("12ABC34501DE35")).toBe("cnpj");
    expect(detectPixKey("52998224724")).toBeUndefined(); // CPF with a wrong check digit
    expect(detectPixKey("+5520987654321")).toBeUndefined(); // area code 20 does not exist
    expect(detectPixKey("not a key")).toBeUndefined();
  });
});

describe("BR Code", () => {
  const KEY = "7d9f0335-8dcc-4054-9bf9-0dbd61d36906";

  it("uses CRC-16/CCITT-FALSE", () => {
    expect(crc16("123456789")).toBe("29B1");
  });

  it("builds the same fields as Vintém's BR Code", () => {
    const code = buildBrCode({ key: KEY, name: "VINTEM SANDBOX", city: "SAO PAULO", amountMinor: 1234, txid: "ABCDEFGHIJKLMNOPQRSTUVWXY" });
    expect(code.startsWith("000201")).toBe(true);
    for (const part of [`26580014br.gov.bcb.pix0136${KEY}`, "52040000", "5303986", "540512.34", "5802BR", "5914VINTEM SANDBOX", "6009SAO PAULO", "62290525ABCDEFGHIJKLMNOPQRSTUVWXY"]) {
      expect(code).toContain(part);
    }
    const body = code.slice(0, -4);
    expect(body.endsWith("6304")).toBe(true);
    expect(code.endsWith(crc16(body))).toBe(true);
  });

  it("strips accents and truncates name and city to their limits", () => {
    const code = buildBrCode({ key: KEY, name: "Padaria Central do Bairro Ltda", city: "São José dos Campos", amountMinor: 100 });
    expect(code).toContain("5925PADARIA CENTRAL DO BAIRR");
    expect(code).toContain("6015SAO JOSE DOS CA");
    expect(code).toContain("54041.00");
    expect(code).toContain("62070503***");
  });

  it("omits the amount when the payer chooses it", () => {
    const code = buildBrCode({ key: KEY, name: "Ana", city: "Recife" });
    expect(code).not.toMatch(/530398654/);
    expect(parseBrCode(code).amountMinor).toBeUndefined();
  });

  it("round-trips through parse", () => {
    const code = buildBrCode({ key: KEY, name: "Ana Souza", city: "Recife", amountMinor: 999999, txid: "PEDIDO42" });
    expect(parseBrCode(code)).toEqual({ key: KEY, name: "ANA SOUZA", city: "RECIFE", amountMinor: 999999, txid: "PEDIDO42" });
  });

  it("rejects a code with one character changed", () => {
    const code = buildBrCode({ key: KEY, name: "Ana", city: "Recife", amountMinor: 1000 });
    const tampered = code.replace("10.00", "90.00");
    expect(() => parseBrCode(tampered)).toThrow(new BrCodeError("CRC mismatch"));
  });

  it("rejects truncated and non-Pix payloads", () => {
    expect(() => parseBrCode("000201")).toThrow(BrCodeError);
    expect(() => parseBrCode("hello")).toThrow(BrCodeError);
  });

  it("refuses inputs that cannot be encoded", () => {
    expect(() => buildBrCode({ key: KEY, name: "Ana", city: "Recife", amountMinor: 0 })).toThrow(BrCodeError);
    expect(() => buildBrCode({ key: KEY, name: "Ana", city: "Recife", amountMinor: 12.5 })).toThrow(BrCodeError);
    expect(() => buildBrCode({ key: KEY, name: "Ana", city: "Recife", txid: "has space" })).toThrow(BrCodeError);
    expect(() => buildBrCode({ key: "", name: "Ana", city: "Recife" })).toThrow(BrCodeError);
    expect(() => buildBrCode({ key: KEY, name: "日本", city: "Recife" })).toThrow(BrCodeError);
  });
});

describe("BR Code keys", () => {
  it("refuses a key with non-ASCII characters, whose length field would not match its bytes", () => {
    expect(() => buildBrCode({ key: "joão@example.com", name: "Ana", city: "Recife" })).toThrow(BrCodeError);
  });

  it("refuses a key that is not a Pix key", () => {
    expect(() => buildBrCode({ key: "x", name: "Ana", city: "Recife" })).toThrow(new BrCodeError("key is not a CPF, CNPJ, e-mail, +55 phone or random (UUID) Pix key"));
  });

  it("rejects a parsed code carrying non-ASCII characters", () => {
    const body = "00020126380014br.gov.bcb.pix0116joão@example.com52040000530398658" + "02BR5903ANA6006RECIFE62070503***6304";
    expect(() => parseBrCode(body + crc16(body))).toThrow(BrCodeError);
  });
});
