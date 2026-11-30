# 0003 — Alphanumeric CNPJ

- Status: accepted
- Date: 2026-11-30

## Context and problem

Normative instruction IN RFB 2.229/2024 introduces CNPJs whose first 12 characters may be uppercase
letters, issued to new registrations from July 2026. The last two characters stay numeric check
digits. Numeric CNPJs already issued remain valid. Code that stores a CNPJ as a number, validates it
with `\d{14}` or computes check digits from `char - '0'` breaks on the new ones.

## Considered options

1. Generate numeric CNPJs only, as most tools still do.
2. Generate both, numeric by default, alphanumeric with `--alpha`.
3. Alphanumeric by default.

## Decision

Option 2. The check-digit routine is shared: each character's value is its ASCII code minus 48, so
digits keep their value and `A`–`Z` map to 17–42. Weights are the classic ones (5,4,3,2,9,8,7,6,5,4,3,2
for the first digit, 6 prepended for the second), and a remainder below 2 gives 0. For an all-digit
CNPJ this is exactly the old algorithm, so one validator accepts both. The Receita Federal's example
`12.ABC.345/01DE-35` is a test vector.

Validation is case-insensitive (input is upper-cased after removing the mask). Generation always
emits upper case.

## Consequences

- `--alpha` gives teams a quick way to find code that assumes digits.
- Numeric stays the default because most systems under test still only see numeric CNPJs today.
  Revisit when alphanumeric ones are common.
- Pix CNPJ keys can be alphanumeric too. `detectPixKey` accepts them.
