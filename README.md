# hook-test-notebook — did the new hook really win, or was it luck?

[![CI](https://github.com/mishraak247/hook-test-notebook/actions/workflows/ci.yml/badge.svg)](https://github.com/mishraak247/hook-test-notebook/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Node >= 18](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](package.json)

**One viral video proves nothing about your hook.** Shorts/Reels creators
change the first 3 seconds, see one video pop, and rebuild their whole format
around noise. hook-test-notebook is a local-first experiment notebook for
**matched pairs** — similar topics, old hook (A) vs new hook (B) — that stamps
the result **NOT PROVEN YET** until the evidence actually earns a stronger word.

▶ **Live demo:** https://mishraak247.github.io/hook-test-notebook/ (sample data
labelled; your numbers never leave your browser)

![Verdict stamp demo](docs/social-preview.svg)

## 30-second try

Open the demo, or run the core yourself:

```bash
git clone https://github.com/mishraak247/hook-test-notebook.git
cd hook-test-notebook
npm test
node --input-type=module -e "
import { analyzePairs, parsePairsCsv } from './src/core.mjs';
import fs from 'node:fs';
const r = analyzePairs(parsePairsCsv(fs.readFileSync('examples/sample-pairs.csv','utf8')));
console.log(r.verdict, 'pair wins A', r.winsA, 'B', r.winsB, 'sign p =', r.sign.p.toFixed(3));
"
```

Real output on the labelled sample: `PROVEN_ENOUGH pair wins A 0 B 6 sign p = 0.031`

## Why this exists

- Built-in tests don't cover hooks: YouTube title/thumbnail A/B testing is
  long-form only, and Instagram Trial Reels test whole reels, not one variable.
  Creator guides therefore prescribe manual matched pairs, viewed-vs-swiped-away
  as the hook metric, medians over averages, and warn that small numbers
  mislead ([guide](https://magickvid.com/blog/ab-test-titles-and-hooks-shorts),
  [creator A/B testing](https://www.kudozz.in/blog/creator-ab-testing)).
- Generic A/B calculators assume randomly split traffic. Creator pairs are
  **not** random: topic, timing and audience differ, so a pooled p-value alone
  overclaims. This tool requires pair-level consistency (exact sign test)
  *and* a pooled interval excluding zero before it says "proven enough" —
  and still prints the confounding warning.
- Peeking is the silent killer: checking after every post and stopping when
  p < 0.05 inflates false wins far above 5%. The notebook makes you plan the
  pair count first, with a sample-size planner (50% → 60% viewed-rate needs
  ≈388 views/version; 50% → 55% needs ≈1,565).

| | hook-test-notebook | Generic A/B calculator | Spreadsheet vibes |
|---|---|---|---|
| Matched-pair sign test | ✅ exact | ❌ | ❌ |
| Wilson + Newcombe intervals | ✅ | sometimes | ❌ |
| Refuses verdict on 2 lucky videos | ✅ by design | ❌ | ❌ |
| Confounding + peeking warnings | ✅ always | rarely | ❌ |
| EN / हिन्दी / मराठी | ✅ | ❌ | ❌ |
| Uploads / account | none, local only | varies | none |

## How to run a test

1. Pick **one** variable (hook pattern, first frame, opening length).
2. Plan pairs first: 6–10 matched topic pairs is a sane start; alternate
   which version posts first; keep length, voice, look and posting time similar.
3. After ~7 days each, record viewed vs swiped-away counts and average %
   viewed per video as CSV (see `examples/sample-pairs.csv`).
4. Read the stamp. **LEANING** means keep testing, not "adopt and announce".

## API

```js
import { analyzePairs, wilson, signTest, sampleSizePerGroup } from "./src/core.mjs";
wilson(50, 100);              // { p: 0.5, lo: 0.4038, hi: 0.5962 }
signTest(9, 10);              // { wins: 9, nonTies: 10, p: 0.021484375 }
sampleSizePerGroup(0.5, 0.6); // 388
analyzePairs(pairs);          // verdict, intervals, wins, medians, warnings
```

## Honest status & limits

v0.1.0. This is evidence discipline, not causal proof: matched pairs remain
confounded, platforms don't expose per-viewer randomisation for hooks, and
viewed-rate definitions differ by platform. Statistics: Wilson score interval,
Newcombe difference interval, exact binomial sign test, normal-approximation
sample size. 14 tests incl. known values and seeded property tests
(interval containment/shrinkage, sign-test symmetry, verdict never proven
on <4 pairs). UI strings EN/HI/MR with parity test; keyboard-focus visible;
`aria-live` results; reduced-motion respected.

## Roadmap

See issues: per-pair chart, sequential-monitoring correction, import helpers
for Studio exports, shareable verdict card image.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
and [SECURITY.md](SECURITY.md). MIT licensed — see [LICENSE](LICENSE).
