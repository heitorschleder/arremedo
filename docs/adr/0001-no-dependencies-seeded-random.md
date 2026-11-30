# 0001 — No runtime dependencies, one seeded generator

- Status: accepted
- Date: 2026-11-30

## Context and problem

Test data has to be reproducible. When a test fails on a generated CPF, the next run must produce
the same CPF, on a colleague's machine and in CI. A generator is also something people add to many
projects, so every dependency it brings is one more thing to audit.

## Considered options

1. A faker library with a Brazilian locale.
2. `Math.random` wrapped in helpers.
3. Our own small seeded PRNG, with every draw going through it.

## Decision

Option 3. `src/random.ts` hashes the seed string with cyrb128 into four 32-bit words and runs sfc32
on them. Both use only 32-bit integer operations, so the sequence is the same on any JavaScript
engine. A golden test pins one output, and CI runs on Node 20 and 22. ESLint bans `Math.random`.
Without `--seed` the CLI draws 8 bytes from `crypto.randomBytes`, uses them as the seed and prints
it on stderr, so an unseeded run can still be replayed.

Faker libraries carry far more than this needs, and their Brazilian locales generate unrelated
fields: a CPF from one state next to a phone from another. They also change outputs between
versions, which breaks pinned fixtures.

## Consequences

- No runtime dependencies. The CLI uses `node:util` `parseArgs`.
- sfc32 is not cryptographic. That does not matter for test data, but the generated values must
  never be used as secrets (the random Pix key is a UUID shape, not a secure token).
- Changing the order of draws in a generator changes its output for a given seed. The golden
  snapshot test catches it, and such a change needs a minor version bump.
