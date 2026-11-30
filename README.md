# arremedo

Fake Brazilian test data with valid formats: CPF, CNPJ (numeric and the new alphanumeric format),
CEP and addresses, phone numbers, Pix keys and Pix copy-and-paste codes, plus person and company
records that hang together. A command-line tool and a TypeScript library with no runtime
dependencies. Pass a seed and the output is the same on every run and every machine.

*Arremedo* is Portuguese for an imitation.

## Why

Brazilian systems check what they receive. A CPF needs its two check digits, a CNPJ too, a Pix code
needs its CRC, and a phone needs an area code that exists. Test data that ignores this fails
validation before it reaches the code under test. Copying real documents into fixtures is worse.
arremedo generates values that pass these checks and keeps them consistent where a validator might
look: a person's CPF region, phone area code and CEP all point to the same state.

It was built for the portfolio's own systems: sign-ups and Pix keys in Vintém, buyers and sellers
in Balaio, operator cases in Prosa.

## Run

Node 20.11 or later:

```bash
npm ci && npm run build
node dist/src/cli.js help        # or: npm link, then arremedo help
```

```
$ arremedo cpf -n 3 --seed readme
19826440795
20656281898
86108755393

$ arremedo cpf --uf SP --masked --seed readme
719.826.448-42

$ arremedo cnpj --alpha --masked -n 2 --seed readme
Q6.ZW7.NFE/0001-18
1U.92O.LMA/0001-79

$ arremedo phone --ddd 61 --landline --seed readme
+55 61 4198-2644

$ arremedo pix-code --key user@example.com --amount 25,90 --name 'Padaria Central' --city 'São José dos Campos' --txid PEDIDO42
00020126380014br.gov.bcb.pix0116user@example.com520400005303986540525.905802BR5915PADARIA CENTRAL6015SAO JOSE DOS CA62120508PEDIDO4263043275

$ arremedo check 12.ABC.345/01DE-35
cnpj valid (alphanumeric)

$ arremedo check 529.982.247-24        # exits 1
cpf invalid: check digits do not match
```

Records print as JSON by default:

```
$ arremedo company --uf SC --alpha --masked --seed readme
[
  {
    "legalName": "Mendes Serviços de Informática Ltda",
    "tradeName": "Tech Mendes",
    "cnpj": "ZW.7NF.E1U/0001-18",
    "email": "contato.mendes20@example.org",
    "phone": "+55 48 4281-3861",
    "address": {
      "street": "Travessa São João",
      "number": "2315",
      "district": "Vila Nova",
      "city": "Florianópolis",
      "uf": "SC",
      "cep": "89798-976"
    }
  }
]
```

and as CSV, NDJSON or plain lines with `--format`:

```
$ arremedo person --format csv -n 2 --seed readme --date 2026-11-30
name,cpf,birthDate,email,phone,address.street,address.number,address.district,address.city,address.uf,address.cep,address.complement,pixKey.type,pixKey.key
Patrícia Moura Teixeira,26440820486,1991-05-24,patricia.teixeira65@example.net,+55 84 98138-6108,Rua da Estação,3151,Alto da Colina,Mossoró,RN,59191-333,Casa 2,phone,+5584981386108
Renata Pereira Moura,30289066948,1985-01-21,renata.moura75@example.com,+55 41 92229-4073,Travessa da Paz,936,Vila Esperança,Maringá,PR,84668-230,,phone,+5541922294073
```

### Commands

| Command | Output | Options |
| --- | --- | --- |
| `cpf` | 11 digits | `--uf` sets the fiscal region (9th digit), `--masked` |
| `cnpj` | 14 characters | `--alpha` for the alphanumeric format, `--branch N` (default `0001`), `--masked` |
| `cep` | `00000-000` | `--uf` |
| `address` | street, number, complement, district, city, state, CEP | `--uf` |
| `phone` | `+55 DD 9NNNN-NNNN` | `--uf` or `--ddd N`, `--landline` |
| `pix-key` | key as the Pix directory stores it | `--type cpf\|cnpj\|email\|phone\|random` (default `random`) |
| `pix-code` | static Pix BR Code | `--key` (must be a valid Pix key; default a random key), `--amount` (reais, `12.34` or `12,34`), `--name`, `--city`, `--txid` |
| `person` | name, CPF, birth date, e-mail, phone, address, Pix key | `--uf`, `--masked`, `--date YYYY-MM-DD` (reference for ages) |
| `company` | legal and trade name, CNPJ, e-mail, landline, address | `--uf`, `--alpha`, `--masked` |
| `check <value>` | type and verdict; exit 0 valid, 1 invalid | `--as cpf\|cnpj\|cep\|phone\|pix-key\|pix-code` |

Every generator takes `-n/--count` (1 to 100,000; values are distinct within a run), `--seed` and
`--format text|json|ndjson|csv`. Without `--seed`, the seed used goes to stderr (`seed: 6854fc33bbb2ee45`),
so any run can be replayed. A person's birth date depends on the reference date, so pin `--date` as
well when a fixture must never change. Bad options exit 2 with a message naming the option.

### As a library

```ts
import { createRandom, generatePerson, isValidCnpj, buildBrCode } from "arremedo";

const { random } = createRandom("checkout-tests");
const buyer = generatePerson(random, { uf: "PE", masked: false, today: new Date("2026-11-30") });
isValidCnpj("12.ABC.345/01DE-35"); // true
buildBrCode({ key: buyer.pixKey.key, name: buyer.name, city: buyer.address.city, amountMinor: 1990 });
```

The package is not published; install it from a local path or a git URL.

## What the data guarantees, and what it does not

- **Valid where a validator checks.** CPF and CNPJ check digits, a CEP prefix assigned to the state,
  an area code in use in that state, a mobile number starting with 9, a BR Code whose CRC-16 matches.
  Generated BR Codes carry the same fields as Vintém's (`26…br.gov.bcb.pix`, `5303986`, `5802BR`, name
  up to 25 characters, city up to 15, no accents).
- **Fake by construction.** Names are combinations of common given names and surnames, streets have
  generic names, e-mails use the reserved `example.com`, `example.net` and `example.org` domains
  (RFC 2606), so no mail can reach anyone.
- **Not checked against any registry.** A CPF with valid check digits may well belong to someone,
  and a phone number may ring a real line. Use the data for tests and demos. Do not use it to sign
  up for real services.
- **Consistent within a record, not geographically exact.** The CEP belongs to the state, not
  necessarily to the city. Cities are three real municipalities per state (the Federal District has
  one).

See [ADR 0002](docs/adr/0002-data-sources-and-fakeness.md).

## The alphanumeric CNPJ

From July 2026 the Receita Federal issues CNPJs whose first 12 characters may be letters (IN RFB
2.229/2024). The check digits stay numeric. The algorithm is unchanged, except that each character
counts as its ASCII code minus 48, so `A` is 17 and `Z` is 42. Existing numeric CNPJs stay valid.
`--alpha` generates the new format, and `check` and `isValidCnpj` accept both. Systems that store
CNPJs as numbers or validate them with `\d{14}` will break on the new format, which makes these
values worth having in a test suite now ([ADR 0003](docs/adr/0003-alphanumeric-cnpj.md)).

## Tests

```bash
npm test            # Vitest, 91 tests
npm run lint && npm run typecheck
```

The tests use known vectors (the Receita Federal's `12.ABC.345/01DE-35`, CRC-16 `123456789` → `29B1`,
Vintém's BR Code fields) and generate thousands of values per property. A golden test pins the random
generator so the same seed gives the same output on every Node version.

## Decisions

- [0001: No runtime dependencies, one seeded generator](docs/adr/0001-no-dependencies-seeded-random.md)
- [0002: Data sources and what "fake" means](docs/adr/0002-data-sources-and-fakeness.md)
- [0003: Alphanumeric CNPJ](docs/adr/0003-alphanumeric-cnpj.md)

Study notes in Portuguese: [`docs/how-it-works.pt-BR.md`](docs/how-it-works.pt-BR.md).

---

Built with AI under the direction and review of Heitor Schleder.
