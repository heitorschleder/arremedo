import { stripAccents } from "../names.js";
import { detectPixKey } from "./pix.js";

/** A static Pix BR Code (EMV merchant-presented QR payload), the "copy and paste" string. */
export interface BrCodeFields {
  key: string;
  name: string;
  city: string;
  amountMinor?: number;
  txid: string;
}

export class BrCodeError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "BrCodeError";
  }
}

const PIX_GUI = "br.gov.bcb.pix";
const NAME_MAX = 25;
const CITY_MAX = 15;
const TXID = /^[A-Za-z0-9]{1,25}$/;
const PRINTABLE_ASCII = /^[\x20-\x7E]+$/;

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF), as four upper-case hex digits. */
export function crc16(payload: string): string {
  let crc = 0xffff;
  for (const byte of Buffer.from(payload, "utf8")) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function tlv(id: string, value: string): string {
  if (value.length > 99) throw new BrCodeError(`field ${id} is longer than 99 characters`);
  return id + String(value.length).padStart(2, "0") + value;
}

/** Upper-case printable ASCII without accents, cut to the field's limit. */
function merchantText(label: string, text: string, max: number): string {
  const clean = stripAccents(text).toUpperCase().replace(/[^\x20-\x7E]/g, "").trim().slice(0, max).trim();
  if (clean === "") throw new BrCodeError(`${label} has no characters a BR Code can carry`);
  return clean;
}

function formatAmount(minor: number): string {
  if (!Number.isSafeInteger(minor) || minor <= 0) throw new BrCodeError("amount must be a positive whole number of centavos");
  const text = `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, "0")}`;
  if (text.length > 13) throw new BrCodeError("amount is too large for a BR Code");
  return text;
}

export function buildBrCode(o: { key: string; name: string; city: string; amountMinor?: number; txid?: string }): string {
  const key = o.key.trim();
  if (key === "") throw new BrCodeError("key is empty");
  // Field lengths count characters while readers count bytes; only ASCII keeps the two equal.
  if (!PRINTABLE_ASCII.test(key)) throw new BrCodeError("key must be printable ASCII");
  if (!detectPixKey(key)) throw new BrCodeError("key is not a CPF, CNPJ, e-mail, +55 phone or random (UUID) Pix key");
  const txid = o.txid ?? "***";
  if (txid !== "***" && !TXID.test(txid)) throw new BrCodeError("txid must be 1 to 25 letters or digits");
  const body =
    tlv("00", "01") +
    tlv("26", tlv("00", PIX_GUI) + tlv("01", key)) +
    tlv("52", "0000") +
    tlv("53", "986") +
    (o.amountMinor === undefined ? "" : tlv("54", formatAmount(o.amountMinor))) +
    tlv("58", "BR") +
    tlv("59", merchantText("name", o.name, NAME_MAX)) +
    tlv("60", merchantText("city", o.city, CITY_MAX)) +
    tlv("62", tlv("05", txid)) +
    "6304";
  return body + crc16(body);
}

function readTlv(text: string): Map<string, string> {
  const fields = new Map<string, string>();
  let i = 0;
  while (i < text.length) {
    const id = text.slice(i, i + 2);
    const len = Number(text.slice(i + 2, i + 4));
    if (!/^\d{2}$/.test(id) || !/^\d{2}$/.test(text.slice(i + 2, i + 4)) || i + 4 + len > text.length) {
      throw new BrCodeError(`malformed field at position ${i}`);
    }
    fields.set(id, text.slice(i + 4, i + 4 + len));
    i += 4 + len;
  }
  return fields;
}

export function parseBrCode(payload: string): BrCodeFields {
  const code = payload.trim();
  if (!PRINTABLE_ASCII.test(code)) throw new BrCodeError("a BR Code holds printable ASCII only");
  if (code.length < 8 || code.slice(-8, -4) !== "6304") throw new BrCodeError("missing CRC field");
  if (crc16(code.slice(0, -4)) !== code.slice(-4).toUpperCase()) throw new BrCodeError("CRC mismatch");
  const fields = readTlv(code.slice(0, -8));
  if (fields.get("00") !== "01") throw new BrCodeError("payload format indicator must be 01");
  const account = readTlv(fields.get("26") ?? "");
  if (account.get("00")?.toLowerCase() !== PIX_GUI) throw new BrCodeError("not a Pix code (field 26 has no br.gov.bcb.pix)");
  const key = account.get("01");
  if (!key) throw new BrCodeError("missing Pix key");
  if (fields.get("53") !== "986") throw new BrCodeError("currency must be 986 (BRL)");
  const name = fields.get("59");
  const city = fields.get("60");
  if (!name || !city) throw new BrCodeError("missing merchant name or city");
  const amount = fields.get("54");
  if (amount !== undefined && !/^\d+(\.\d{1,2})?$/.test(amount)) throw new BrCodeError(`bad amount ${amount}`);
  const [units = "0", cents = ""] = amount?.split(".") ?? [];
  const txid = readTlv(fields.get("62") ?? "").get("05") ?? "***";
  return {
    key,
    name,
    city,
    ...(amount === undefined ? {} : { amountMinor: Number(units) * 100 + Number(cents.padEnd(2, "0")) }),
    txid,
  };
}
