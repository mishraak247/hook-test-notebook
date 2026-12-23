# Contributing

Thanks for helping creators test hooks honestly.

- Zero dependencies, Node >= 18, `npm test` must stay green.
- Statistics changes need a known-value test from a published source, cited in the PR.
- UI strings live in `src/i18n.mjs`; EN/HI/MR key parity is tested — add all three.
- Never weaken the verdict guardrails (pair count, sign test, interval) without
  discussing the false-positive cost in an issue first.
- No analytics, uploads, or accounts. Local-first is the product.
