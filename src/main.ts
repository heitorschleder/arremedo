import { parseArgs } from "node:util";
import { generateAddress } from "./br/address.js";
import { BrCodeError, buildBrCode } from "./br/brcode.js";
import { formatCnpj, generateCnpj } from "./br/cnpj.js";
import { formatCpf, generateCpf } from "./br/cpf.js";
import { generatePhone } from "./br/phone.js";
import { generatePixKey, PIX_KEY_TYPES, type PixKeyType } from "./br/pix.js";
import { REGIONS } from "./br/regions.js";
import { isUf, type Uf } from "./br/uf.js";
import { CHECK_TYPES, checkValue, type CheckType } from "./check.js";
import { GIVEN_NAMES, SURNAMES } from "./names.js";
import { FORMATS, render, type Format } from "./output.js";
import { createRandom, type Random } from "./random.js";
import { generateCompany, generatePerson, type Company, type Person } from "./records.js";
import { ExhaustedError, unique } from "./unique.js";

export interface Io {
  out(text: string): void;
  err(text: string): void;
  /** Reference date for ages when --date is not given; defaults to now. */
  today?: Date;
}

class UsageError extends Error {}

const MAX_COUNT = 100_000;

const OPTIONS = {
  count: { type: "string", short: "n" },
  seed: { type: "string" },
  format: { type: "string" },
  masked: { type: "boolean" },
  help: { type: "boolean", short: "h" },
  uf: { type: "string" },
  alpha: { type: "boolean" },
  branch: { type: "string" },
  ddd: { type: "string" },
  landline: { type: "boolean" },
  type: { type: "string" },
  key: { type: "string" },
  amount: { type: "string" },
  name: { type: "string" },
  city: { type: "string" },
  txid: { type: "string" },
  date: { type: "string" },
  as: { type: "string" },
} as const;

type Values = ReturnType<typeof parseArgs<{ options: typeof OPTIONS; allowPositionals: true }>>["values"];
type Option = keyof typeof OPTIONS;

const COMMON: readonly Option[] = ["count", "seed", "format", "help"];

interface Command {
  options: readonly Option[];
  /** Records print as JSON unless --format says otherwise; scalars print one per line. */
  record: boolean;
  generate(random: Random, v: Values, ctx: { uf?: Uf; today: Date }): string | object;
  /** What makes two results the same for the uniqueness guarantee; the whole value by default. */
  key?: (value: string | object) => unknown;
}

const HELP = `arremedo: fake but valid-format Brazilian test data

Usage: arremedo <command> [options]

Commands:
  cpf         CPF                                --uf, --masked
  cnpj        CNPJ                               --alpha, --branch N, --masked
  cep         CEP                                --uf
  address     full address (record)              --uf
  phone       phone number                       --uf | --ddd N, --landline
  pix-key     Pix key                            --type cpf|cnpj|email|phone|random (default random)
  pix-code    static Pix BR Code (copy and paste) --key, --amount 12.34, --name, --city, --txid
  person      person record                      --uf, --masked, --date YYYY-MM-DD
  company     company record                     --uf, --alpha, --masked
  check       validate a value, exit 1 if invalid  arremedo check <value> [--as ${CHECK_TYPES.join("|")}]
  help        this text

Options for every generator:
  -n, --count N    how many (1 to ${MAX_COUNT}; values are distinct within a run)
  --seed S         reproduce a run; without it the seed used is printed on stderr
  --format F       text | json | ndjson | csv (records default to json)

The data is fake: check digits are valid, but no value is looked up in any registry and a
generated document may belong to a real person or company. Use it for tests only.
`;

function parseUf(v: Values): Uf | undefined {
  if (v.uf === undefined) return undefined;
  const uf = v.uf.toUpperCase();
  if (!isUf(uf)) throw new UsageError(`--uf must be a state code such as SP or RJ, not ${v.uf}`);
  return uf;
}

function parseIntOption(name: string, raw: string | undefined, min: number, max: number): number | undefined {
  if (raw === undefined) return undefined;
  if (!/^\d+$/.test(raw) || Number(raw) < min || Number(raw) > max) {
    throw new UsageError(`--${name} must be a whole number from ${min} to ${max}, not ${raw}`);
  }
  return Number(raw);
}

/** Reais with an optional decimal point or comma and up to two decimals, as centavos. */
function parseAmount(raw: string | undefined): number | undefined {
  if (raw === undefined) return undefined;
  const m = /^(\d{1,11})(?:[.,](\d{1,2}))?$/.exec(raw);
  if (!m || Number(raw.replace(",", ".")) <= 0) {
    throw new UsageError(`--amount must be a positive value in reais with up to two decimals, such as 12.34, not ${raw}`);
  }
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

function parseDate(raw: string | undefined, fallback: Date): Date {
  if (raw === undefined) return fallback;
  const date = new Date(`${raw}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== raw) {
    throw new UsageError(`--date must be a date in the form YYYY-MM-DD, not ${raw}`);
  }
  return date;
}

function pickOne<T extends string>(name: string, raw: string | undefined, allowed: readonly T[]): T | undefined {
  if (raw === undefined) return undefined;
  if (!(allowed as readonly string[]).includes(raw)) throw new UsageError(`--${name} must be one of ${allowed.join(", ")}, not ${raw}`);
  return raw as T;
}

const COMMANDS: Record<string, Command> = {
  cpf: {
    options: ["uf", "masked"],
    record: false,
    generate: (r, v, ctx) => {
      const cpf = generateCpf(r, { uf: ctx.uf });
      return v.masked ? formatCpf(cpf) : cpf;
    },
  },
  cnpj: {
    options: ["alpha", "branch", "masked"],
    record: false,
    generate: (r, v) => {
      const cnpj = generateCnpj(r, { alphanumeric: v.alpha ?? false, branch: parseIntOption("branch", v.branch, 1, 9999) });
      return v.masked ? formatCnpj(cnpj) : cnpj;
    },
  },
  cep: { options: ["uf"], record: false, generate: (r, _v, ctx) => generateAddress(r, { uf: ctx.uf }).cep },
  address: { options: ["uf"], record: true, generate: (r, _v, ctx) => generateAddress(r, { uf: ctx.uf }) },
  phone: {
    options: ["uf", "ddd", "landline"],
    record: false,
    generate: (r, v, ctx) => generatePhone(r, { uf: ctx.uf, ddd: parseIntOption("ddd", v.ddd, 11, 99), landline: v.landline ?? false }),
  },
  "pix-key": {
    options: ["type"],
    record: false,
    generate: (r, v) => generatePixKey(r, pickOne<PixKeyType>("type", v.type, PIX_KEY_TYPES) ?? "random"),
  },
  "pix-code": {
    options: ["key", "amount", "name", "city", "txid"],
    record: false,
    generate: (r, v) =>
      buildBrCode({
        key: v.key ?? r.uuid(),
        name: v.name ?? `${r.pick(GIVEN_NAMES)} ${r.pick(SURNAMES)}`,
        city: v.city ?? r.pick(r.pick(REGIONS).cities),
        amountMinor: parseAmount(v.amount),
        txid: v.txid,
      }),
  },
  person: {
    options: ["uf", "masked", "date"],
    record: true,
    generate: (r, v, ctx) => generatePerson(r, { uf: ctx.uf, masked: v.masked ?? false, today: ctx.today }),
    key: (p) => (p as Person).cpf,
  },
  company: {
    options: ["uf", "alpha", "masked"],
    record: true,
    generate: (r, v, ctx) => generateCompany(r, { uf: ctx.uf, masked: v.masked ?? false, alphanumeric: v.alpha ?? false }),
    key: (c) => (c as Company).cnpj,
  },
};

function validateOptions(command: string, allowed: readonly Option[], v: Values): void {
  for (const name of Object.keys(v) as Option[]) {
    if (!COMMON.includes(name) && !allowed.includes(name)) throw new UsageError(`--${name} does not apply to ${command}`);
  }
}

function runCheck(positionals: string[], v: Values, io: Io): number {
  if (positionals.length !== 1) throw new UsageError("check takes exactly one value: arremedo check <value>");
  const format = pickOne<Format>("format", v.format, FORMATS) ?? "text";
  const result = checkValue(positionals[0] as string, pickOne<CheckType>("as", v.as, CHECK_TYPES));
  if (format === "text") {
    const verdict = result.valid ? "valid" : "invalid";
    const detail = result.detail ? (result.valid ? ` (${result.detail})` : `: ${result.detail}`) : "";
    io.out(`${result.type} ${verdict}${detail}\n`);
  } else {
    io.out(format === "json" ? JSON.stringify(result, null, 2) + "\n" : render([result], format));
  }
  return result.valid ? 0 : 1;
}

function execute(argv: string[], io: Io): number {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true, strict: true });
  } catch (e) {
    throw new UsageError((e as Error).message);
  }
  const { values: v, positionals } = parsed;
  const [name, ...rest] = positionals;
  if (v.help || name === "help") {
    io.out(HELP);
    return 0;
  }
  if (name === undefined) throw new UsageError("missing command; run arremedo help");
  if (name === "check") {
    validateOptions(name, ["as"], v);
    return runCheck(rest, v, io);
  }
  const command = COMMANDS[name];
  if (!command) throw new UsageError(`unknown command ${name}; run arremedo help`);
  if (rest.length > 0) throw new UsageError(`${name} takes no arguments, got ${rest.join(" ")}`);
  validateOptions(name, command.options, v);

  const count = parseIntOption("count", v.count, 1, MAX_COUNT) ?? 1;
  const format = pickOne<Format>("format", v.format, FORMATS) ?? (command.record ? "json" : "text");
  const ctx = { uf: parseUf(v), today: parseDate(v.date, io.today ?? new Date()) };
  const { random, seed } = createRandom(v.seed);
  const rows = unique(() => command.generate(random, v, ctx), count, { key: command.key });
  if (v.seed === undefined) io.err(`seed: ${seed}\n`);
  io.out(render(rows, format));
  return 0;
}

/** Runs the CLI with `argv` (without node and script); returns the exit code. */
export function main(argv: string[], io: Io): number {
  try {
    return execute(argv, io);
  } catch (e) {
    if (e instanceof UsageError || e instanceof ExhaustedError || e instanceof BrCodeError || e instanceof RangeError) {
      io.err(`arremedo: ${e.message}\n`);
      return 2;
    }
    throw e;
  }
}
