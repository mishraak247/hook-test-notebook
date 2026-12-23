import { test } from "node:test";
import assert from "node:assert/strict";
import { wilson, differenceCI, signTest, sampleSizePerGroup, normQuantile, analyzePairs, parsePairsCsv, median } from "../src/core.mjs";
import { STRINGS } from "../src/i18n.mjs";

const close = (a, b, eps = 1e-4) => assert.ok(Math.abs(a - b) < eps, `${a} !~= ${b}`);

test("Wilson known value 50/100", () => {
  const w = wilson(50, 100);
  close(w.p, 0.5); close(w.lo, 0.4038, 1e-3); close(w.hi, 0.5962, 1e-3);
});
test("Wilson at boundaries stays inside [0,1]", () => {
  assert.equal(wilson(0, 10).lo, 0);
  assert.equal(wilson(10, 10).hi, 1);
});
test("sign test exact known values", () => {
  close(signTest(9, 10).p, 0.021484375, 1e-12);
  close(signTest(5, 5).p, 0.0625, 1e-12);
  assert.equal(signTest(0, 0).p, 1);
});
test("normQuantile known values", () => {
  close(normQuantile(0.975), 1.959964, 1e-6);
  close(normQuantile(0.5), 0, 1e-9);
  close(normQuantile(0.8), 0.841621, 1e-6);
});
test("sample size: 50% -> 60% needs ~388/group; smaller effect needs more", () => {
  const n = sampleSizePerGroup(0.5, 0.6);
  assert.ok(n >= 380 && n <= 400, `n=${n}`);
  assert.ok(sampleSizePerGroup(0.5, 0.55) > n);
});
test("difference CI excludes zero only with real separation", () => {
  const big = differenceCI({ viewed: 400, total: 1000 }, { viewed: 600, total: 1000 });
  assert.ok(big.lo > 0);
  const small = differenceCI({ viewed: 4, total: 10 }, { viewed: 6, total: 10 });
  assert.ok(small.lo < 0 && small.hi > 0);
});
test("verdict refuses to prove on 2 lucky pairs", () => {
  const r = analyzePairs([
    { a: { viewed: 30, total: 100 }, b: { viewed: 90, total: 100 } },
    { a: { viewed: 30, total: 100 }, b: { viewed: 90, total: 100 } },
  ]);
  assert.equal(r.verdict, "NOT_PROVEN_YET");
});
test("verdict proven enough: 9/10 pairs + pooled separation", () => {
  const pairs = Array.from({ length: 10 }, (_, i) => i === 0
    ? { a: { viewed: 620, total: 1000, apv: 55 }, b: { viewed: 600, total: 1000, apv: 54 } }
    : { a: { viewed: 500, total: 1000, apv: 50 }, b: { viewed: 650, total: 1000, apv: 62 } });
  const r = analyzePairs(pairs);
  assert.equal(r.verdict, "PROVEN_ENOUGH");
  assert.equal(r.winsB, 9);
  assert.equal(r.medianApvB, 62);
});
test("CSV parse with header and apv", () => {
  const rows = parsePairsCsv("pair,a_viewed,a_total,b_viewed,b_total,a_apv,b_apv\ntopic-1,40,100,55,100,48,57\n");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].b.viewed, 55);
  assert.throws(() => parsePairsCsv("x,1,2\n"), RangeError);
});
test("median", () => { assert.equal(median([3, 1, 2]), 2); assert.equal(median([1, 2, 3, 4]), 2.5); });

// Seeded property tests
let seed = 42;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
test("property: Wilson interval always contains p and shrinks with n", () => {
  for (let i = 0; i < 300; i++) {
    const n = 5 + Math.floor(rnd() * 500);
    const x = Math.floor(rnd() * (n + 1));
    const w = wilson(x, n);
    assert.ok(w.lo <= w.p && w.p <= w.hi && w.lo >= 0 && w.hi <= 1);
    const wBig = wilson(x * 10, n * 10);
    assert.ok(wBig.hi - wBig.lo <= w.hi - w.lo + 1e-12);
  }
});
test("property: sign test symmetric and monotone in wins", () => {
  for (let n = 1; n <= 20; n++) for (let w = 0; w <= n; w++) {
    close(signTest(w, n).p, signTest(n - w, n).p, 1e-12);
    if (w > n / 2) assert.ok(signTest(w, n).p <= signTest(w - 1, n).p + 1e-12);
  }
});
test("property: verdict never PROVEN with <4 non-tied pairs", () => {
  for (let i = 0; i < 200; i++) {
    const k = 1 + Math.floor(rnd() * 3);
    const pairs = Array.from({ length: k }, () => ({
      a: { viewed: Math.floor(rnd() * 100), total: 100 },
      b: { viewed: Math.floor(rnd() * 100), total: 100 },
    }));
    assert.notEqual(analyzePairs(pairs).verdict, "PROVEN_ENOUGH");
  }
});
test("i18n parity EN/HI/MR", () => {
  const keys = Object.keys(STRINGS.en).sort();
  for (const lang of ["hi", "mr"]) assert.deepEqual(Object.keys(STRINGS[lang]).sort(), keys);
});
