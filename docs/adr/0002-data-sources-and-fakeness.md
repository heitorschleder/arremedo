# 0002 — Data sources and what "fake" means

- Status: accepted
- Date: 2026-11-30

## Context and problem

The data must pass the checks real systems run, without pointing at real people. Some values cannot
be both: any CPF with valid check digits may have been issued to someone.

## Considered options

1. Purely random strings in the right shape (fail check-digit validation).
2. Valid formats from public rules, with fake identity data around them.
3. A list of "known test" documents (there is no official one for CPF or CNPJ).

## Decision

Option 2:

- **Public rules, built in.** CPF and CNPJ check digits (mod 11), the CPF fiscal regions (ninth digit),
  the CEP prefix ranges per state from the Correios table, the area codes (DDD) per state, the mobile
  9-prefix, the BR Code layout from the Banco Central's Pix manual.
- **Identity data that is fake on purpose.** Combinations of 40 common given names and 40 surnames,
  generic street and district names, e-mails only on RFC 2606 reserved domains.
- **Real place names.** Three real municipalities per state (one for the Federal District), so
  addresses read as Brazilian. The CEP agrees with the state, not with the city: per-city ranges are
  much larger tables and no validator we know checks them.
- **No claim of non-existence.** The README states that a generated CPF or phone may exist. Brazil has
  no reserved fictional ranges for either.

## Consequences

- A person record is consistent where checks look: CPF region, phone area code and CEP point to one
  state, and the Pix key is one of the person's own identifiers (or a random key).
- Address-to-city lookups (a CEP API) will not match the city. Fixtures that need that should use a
  real CEP.
- Adding cities or names changes seeded outputs (see ADR 0001).
