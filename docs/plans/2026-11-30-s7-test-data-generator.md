# S7 Arremedo: Brazilian Test Data Generator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A CLI and TypeScript library, `arremedo`, that generates fake but valid-format Brazilian test data (CPF, CNPJ including the 2026 alphanumeric format, CEP and addresses, phones, Pix keys, static Pix BR Codes, person and company records) and checks such values, with seeded reproducible output.

**Architecture:** One package with no runtime dependencies. A seeded PRNG (`src/random.ts`) feeds pure generator modules (`src/br/*.ts`), each paired with its validator. `src/records.ts` composes them into person/company records. `src/output.ts` renders text, JSON, NDJSON or CSV. `src/cli.ts` parses argv and wires it all. Same seed and same arguments → byte-identical output.

**Tech Stack:** Node ≥ 20.11, TypeScript (strict), Vitest, ESLint (typescript-eslint). Toolchain copied from `gancho` (S6).

**Spec:** `docs/superpowers/specs/2026-11-29-portfolio-roadmap-design.md` (satellite "gerador de dados de teste (CLI)"); backlog item S7: "Test data generator CLI (BR documents, addresses, Pix keys — all fake/valid-format)".

## Global Constraints

- Repo `heitorschleder/arremedo` ("arremedo" = imitation), private, from `repo-template`. Public text in English; `docs/how-it-works.pt-BR.md` in Portuguese.
- README ends with "Built with AI under the direction and review of Heitor Schleder".
- No runtime dependencies; dev dependencies only. Not published to npm (`"private": true`).
- Every commit ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Emails only on RFC 2606 reserved domains (`example.com`, `example.net`, `example.org`). Names are combinations of common given names and surnames; street names are generic. README states that check digits are valid but values are not checked against any registry and may coincide with real documents; for tests only.
- No UI, so no screenshots; DESIGN-RULES §10 applies to CLI output and code.

## Review Focus

1. `--seed abc` twice → identical output, across Node 20 and 22; no `Math.random` anywhere (lint rule `no-restricted-properties`). Test: Task 1 and Task 6.
2. `-n 5000 cpf` → 5000 distinct values (uniqueness within a run, retry on collision; fail with a clear error if the space for the given constraints is exhausted). Test: Task 2.
3. Inputs to `check` with masks, spaces or lower-case letters (`12.abc.345/01de-35`) → accepted when valid; repeated digits (`111.111.111-11`, `00000000000000`) → invalid. Test: Task 2.
4. Accented names and long cities in BR Codes (`São José dos Campos`) → ASCII upper case, truncated to EMV limits (name 25, city 15), CRC still valid. Test: Task 4.
5. CSV with a comma, quote or newline in a field → RFC 4180 quoting; nested address flattened to `address.street` etc. Test: Task 5.

---

## File Structure

```
src/random.ts          seeded PRNG (cyrb128 → sfc32), Random interface
src/br/cpf.ts          generate/validate/format CPF (fiscal region by UF)
src/br/cnpj.ts         generate/validate/format CNPJ, numeric and alphanumeric
src/br/regions.ts      UF table: name, CEP ranges, DDDs, CPF region digit, cities
src/br/address.ts      CEP + address generation
src/br/phone.ts        phone generation/validation
src/br/pix.ts          Pix keys (cpf, cnpj, email, phone, random) + key type detection
src/br/brcode.ts       static BR Code build/parse with CRC16-CCITT-FALSE
src/records.ts         person and company records, names data
src/output.ts          text/json/ndjson/csv rendering
src/check.ts           detect and validate any supported value
src/cli.ts             entry (bin "arremedo"); src/index.ts library exports
test/*.test.ts
docs/adr/0001-0003, docs/how-it-works.pt-BR.md, README.md, .github/workflows/ci.yml
```

## Task 1: Scaffold and seeded PRNG

**Files:** `package.json` (`"type": "module"`, `bin: {arremedo: dist/src/cli.js}`, scripts as in gancho minus UI/e2e), `tsconfig.json`, `tsconfig.build.json`, `eslint.config.mjs` (gancho's, plus `no-restricted-properties` banning `Math.random`), `vitest.config.ts`, CI (Node 20 and 22: `npm ci`, lint, typecheck, test, build, then `node dist/src/cli.js cpf --seed ci -n 3`). `src/random.ts`, `test/random.test.ts`.

**Interfaces — Produces:**
```ts
export interface Random { next(): number /* [0,1) */; int(min: number, maxInclusive: number): number;
  pick<T>(items: readonly T[]): T; digits(n: number): string; uuid(): string /* v4 shape */ }
export function createRandom(seed?: string): { random: Random; seed: string }  // no seed → 16 hex chars from crypto.randomBytes
```

- [ ] Create repo: from `~/projects/portfolio`, `gh repo create heitorschleder/arremedo --private --template heitorschleder/repo-template --clone`; branch `s7-test-data-generator`.
- [ ] Failing tests: same seed → same 10 values; different seeds differ; `int(1, 6)` over 6000 draws hits every face, each 800–1200; `uuid()` matches `/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/`; no seed → returned `seed` is 16 hex chars and replaying it reproduces the sequence; golden: `createRandom("arremedo").random.digits(11)` equals the value recorded on first run (pins the algorithm across Node versions).
- [ ] Implement cyrb128 string hash → sfc32 (32-bit ops only). Tests pass, lint/typecheck clean. Commit `chore: toolchain, CI and seeded PRNG`.

## Task 2: CPF and CNPJ

**Files:** `src/br/regions.ts` (UF codes only needed here: `cpfRegion`), `src/br/cpf.ts`, `src/br/cnpj.ts`, tests.

**Interfaces — Produces:**
```ts
export type Uf = "AC"|"AL"|"AP"|"AM"|"BA"|"CE"|"DF"|"ES"|"GO"|"MA"|"MT"|"MS"|"MG"|"PA"|"PB"|"PR"|"PE"|"PI"|"RJ"|"RN"|"RS"|"RO"|"RR"|"SC"|"SP"|"SE"|"TO";
generateCpf(r: Random, opts?: { uf?: Uf }): string            // 11 digits
isValidCpf(v: string): boolean; formatCpf(digits: string): string  // 000.000.000-00
cpfUfs(digits: string): Uf[]                                   // from 9th digit
generateCnpj(r: Random, opts?: { alphanumeric?: boolean; branch?: number /* default 1 */ }): string // 14 chars
isValidCnpj(v: string): boolean; formatCnpj(v: string): string // 00.000.000/0000-00
normalizeDocument(v: string): string  // strip . / - spaces, upper-case
unique<T>(gen: () => T, n: number, maxTries?: number): T[]     // throws ExhaustedError
```
CPF region digit: 0 RS; 1 DF GO MT MS TO; 2 AC AM AP PA RO RR; 3 CE MA PI; 4 AL PB PE RN; 5 BA SE; 6 MG; 7 ES RJ; 8 SP; 9 PR SC.
CNPJ: char value = ASCII − 48; DV1 weights 5,4,3,2,9,8,7,6,5,4,3,2; DV2 weights 6,5,4,3,2,9,8,7,6,5,4,3,2; DV = r < 2 ? 0 : 11 − r with r = sum % 11. Alphanumeric: first 12 chars from `[0-9A-Z]`, DVs numeric (IN RFB 2.229/2024).

- [ ] Failing tests: `isValidCpf("529.982.247-25")` true, `...-24` false; all 10 repeated-digit CPFs false; `generateCpf(r, {uf: "SP"})[8] === "8"`; 1000 generated CPFs all valid; `isValidCnpj("11.222.333/0001-81")` true; `isValidCnpj("12.ABC.345/01DE-35")` true and `"12abc34501de35"` true, `...-36` false; alphanumeric generation produces at least one letter in 100 runs and all valid; numeric branch is `0001`; `"00000000000000"` false; `unique(() => generateCpf(r), 5000)` length 5000 distinct; `unique(() => "x", 2)` throws `ExhaustedError`.
- [ ] Run → FAIL. Implement. Run → PASS. Commit `feat: CPF and CNPJ (numeric and alphanumeric) with check digits`.

## Task 3: Regions, addresses, phones

**Files:** complete `src/br/regions.ts`, `src/br/address.ts`, `src/br/phone.ts`, tests.

**Interfaces — Produces:**
```ts
interface Region { uf: Uf; name: string; cep: [number, number][] /* 5-digit prefix ranges */; ddds: number[]; cities: string[] }
REGIONS: readonly Region[]
interface Address { street: string; number: string; complement?: string; district: string; city: string; uf: Uf; cep: string /* 00000-000 */ }
generateAddress(r: Random, opts?: { uf?: Uf }): Address
ufForCep(cep: string): Uf | undefined
generatePhone(r: Random, opts?: { uf?: Uf; ddd?: number; landline?: boolean }): string // "+55 11 98765-4321"
isValidPhone(v: string): boolean   // valid DDD; mobile 9 digits starting with 9, landline 8 digits starting 2-5
```
CEP prefix ranges (Correios public table): SP 01000-19999; RJ 20000-28999; ES 29000-29999; MG 30000-39999; BA 40000-48999; SE 49000-49999; PE 50000-56999; AL 57000-57999; PB 58000-58999; RN 59000-59999; CE 60000-63999; PI 64000-64999; MA 65000-65999; PA 66000-68899; AP 68900-68999; AM 69000-69299, 69400-69899; RR 69300-69399; AC 69900-69999; DF 70000-72799, 73000-73699; GO 72800-72999, 73700-76799; RO 76800-76999; TO 77000-77999; MT 78000-78899; MS 79000-79999; PR 80000-87999; SC 88000-89999; RS 90000-99999.
DDDs: SP 11-19; RJ 21 22 24; ES 27 28; MG 31-35 37 38; PR 41-46; SC 47-49; RS 51 53 54 55; DF 61; GO 62 64; TO 63; MT 65 66; MS 67; AC 68; RO 69; BA 71 73 74 75 77; SE 79; PE 81 87; AL 82; PB 83; RN 84; CE 85 88; PI 86 89; PA 91 93 94; AM 92 97; RR 95; AP 96; MA 98 99.
Cities: 3 real municipalities per UF (capital first). The CEP agrees with the state, not necessarily the city (documented).

- [ ] Failing tests: 27 regions, CEP ranges cover 01000–99999 without overlap; every generated address's `ufForCep(cep) === uf`; `generateAddress(r, {uf: "BA"}).city` is in BA's cities; `ufForCep("01310-100") === "SP"`, `"00999-000"` undefined; phone with `{uf: "RJ"}` uses 21/22/24; `isValidPhone("+55 11 98765-4321")` true, DDD 20 false, mobile not starting with 9 false; landline `+55 11 3456-7890` true.
- [ ] Run → FAIL. Implement. PASS. Commit `feat: regions, addresses and phone numbers`.

## Task 4: Pix keys and BR Codes

**Files:** `src/br/pix.ts`, `src/br/brcode.ts`, tests.

**Interfaces — Produces:**
```ts
type PixKeyType = "cpf" | "cnpj" | "email" | "phone" | "random"
generatePixKey(r: Random, type: PixKeyType): string  // cpf 11 digits, cnpj 14, email lower-case @example.*, phone "+55DDDNNNNNNNNN", random uuid v4
detectPixKey(v: string): PixKeyType | undefined       // also requires check digits for cpf/cnpj
crc16(s: string): string                              // CCITT-FALSE, 4 upper hex
buildBrCode(o: { key: string; name: string; city: string; amountMinor?: number; txid?: string }): string
parseBrCode(s: string): { key: string; name: string; city: string; amountMinor?: number; txid: string } // throws BrCodeError(reason)
```
Layout: `000201` · `26` [`00` `br.gov.bcb.pix`, `01` key] · `52040000` · `5303986` · `54` amount (`12.34`, omitted if none) · `5802BR` · `59` name · `60` city · `62` [`05` txid, default `***`] · `6304` + CRC over everything before it including `6304`. Name/city: strip diacritics (NFD + remove `\p{M}`), upper case, truncate 25/15. txid `[A-Za-z0-9]{1,25}`.

- [ ] Failing tests: `crc16("123456789") === "29B1"`; vintem's vector (key `7d9f0335-8dcc-4054-9bf9-0dbd61d36906`, `VINTEM SANDBOX`, `SAO PAULO`, 1234, txid `ABCDEFGHIJKLMNOPQRSTUVWXY`) contains `26580014br.gov.bcb.pix01367d9f0335-8dcc-4054-9bf9-0dbd61d36906`, `540512.34`, `5914VINTEM SANDBOX`, `6009SAO PAULO`, `62290525ABCDEFGHIJKLMNOPQRSTUVWXY` and ends with its own CRC; `"Padaria Central do Bairro Ltda"`/`"São José dos Campos"` → `5925PADARIA CENTRAL DO BAIRR`, `6015SAO JOSE DOS CA`; build→parse round-trips; one changed char → `BrCodeError` "CRC mismatch"; each key type generated 100× is detected as its own type; `"user@Example.com"` → email.
- [ ] Run → FAIL. Implement. PASS. Commit `feat: Pix keys and static BR Codes`.

## Task 5: Records and output

**Files:** `src/records.ts`, `src/output.ts`, tests.

**Interfaces — Produces:**
```ts
interface Person { name: string; cpf: string; birthDate: string /* YYYY-MM-DD, age 18-80 at a reference date */; email: string; phone: string; address: Address; pixKey: { type: PixKeyType; key: string } }
interface Company { legalName: string /* "<surname> <activity> Ltda" */; tradeName: string; cnpj: string; email: string; phone: string; address: Address }
generatePerson(r: Random, opts: { uf?: Uf; masked: boolean; today: Date }): Person
generateCompany(r: Random, opts: { uf?: Uf; masked: boolean; alphanumeric?: boolean }): Company
type Format = "text" | "json" | "ndjson" | "csv"
render(rows: (string | object)[], format: Format): string  // text: one per line (objects as JSON); json: pretty array; csv: header of flattened keys
```
Person: phone and address share the UF; CPF region matches that UF; email `given.surname<2 digits>@example.*` without accents. Masked → formatted CPF/CNPJ.

- [ ] Failing tests: person with `{uf: "PE"}` has address.uf PE, CPF 9th digit 4, phone DDD 81 or 87; age within 18–80 for `today` 2026-11-30; email ASCII and reserved domain; company CNPJ valid; csv of `[{a: 'x,"y"', b: {c: "1\n2"}}]` → `a,b.c\r\n"x,""y""","1\n2"\r\n`; ndjson one object per line; json parses back.
- [ ] Run → FAIL. Implement. PASS. Commit `feat: person and company records, output formats`.

## Task 6: CLI, check, docs

**Files:** `src/check.ts`, `src/cli.ts`, `src/index.ts`, `test/cli.test.ts` (runs `main(argv, io)` in-process), README, ADRs, pt-BR doc.

**Interfaces — Produces:**
```ts
checkValue(v: string, as?: "cpf"|"cnpj"|"cep"|"phone"|"pix-key"|"pix-code"): { type: string; valid: boolean; detail?: string }
main(argv: string[], io: { out(s: string): void; err(s: string): void; today?: Date }): number // exit code
```
Commands: `cpf [--uf]`, `cnpj [--alpha] [--branch N]`, `cep|address [--uf]`, `phone [--uf|--ddd] [--landline]`, `pix-key [--type]`, `pix-code [--key] [--amount 12.34] [--name] [--city] [--txid]`, `person [--uf]`, `company [--uf] [--alpha]`, `check <value> [--as]`, `help`. Global: `-n/--count` (1, max 100000), `--seed`, `--format`, `--masked`. When no `--seed`, the seed goes to stderr (`seed: <hex>`) so a run can be replayed. Records default to `json`, scalars to `text`. Errors → stderr `arremedo: <message>`, exit 2; `check` invalid → exit 1.

- [ ] Failing tests: `cpf --seed x -n 3` twice equal, 3 valid lines; `cpf --uf ZZ` → exit 2 naming `--uf`; `-n 0` and `-n abc` → exit 2; `check 12.ABC.345/01DE-35` → exit 0, `cnpj valid`; `check 529.982.247-24` → exit 1; `check <generated pix-code>` → valid; `pix-code --amount 12.345` → exit 2; `person --format csv -n 2` → header + 2 rows; no seed → stderr `seed: [0-9a-f]{16}`; `help` lists every command; seeded golden output for `person --seed arremedo` stays stable.
- [ ] Run → FAIL. Implement. PASS. Build and run `node dist/src/cli.js person --seed demo --masked`.
- [ ] Docs: README (what, install from source, every command with real output, library use, "fake data" caveats, alphanumeric CNPJ note), ADR 0001 no deps + seeded PRNG, ADR 0002 data sources and what "fake" guarantees, ADR 0003 alphanumeric CNPJ, `docs/how-it-works.pt-BR.md`. Commit `feat: arremedo CLI with check command` and `docs: README, ADRs and study notes`.
