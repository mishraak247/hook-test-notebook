// hook-test-notebook core — honest statistics for creator hook experiments.
// Pure functions, zero dependencies. Not a causal-inference engine: matched
// pairs posted at different times are still confounded by topic and timing,
// and every verdict carries that warning.

export const Z95 = 1.959963984540054;

function checkCount(x, n) {
  if (!Number.isInteger(x) || !Number.isInteger(n) || n <= 0 || x < 0 || x > n) {
    throw new RangeError(`need integers 0 <= x <= n, n > 0; got x=${x} n=${n}`);
  }
}

/** Wilson score interval for a binomial proportion. */
export function wilson(x, n, z = Z95) {
  checkCount(x, n);
  const p = x / n;
  const d = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / d;
  const half = (z / d) * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return { p, lo: Math.min(p, Math.max(0, centre - half)), hi: Math.max(p, Math.min(1, centre + half)) };
}

/** Newcombe interval for pB - pA, built from the two Wilson intervals. */
export function differenceCI(a, b, z = Z95) {
  const wa = wilson(a.viewed, a.total, z);
  const wb = wilson(b.viewed, b.total, z);
  const diff = wb.p - wa.p;
  const lo = diff - Math.sqrt((wb.p - wb.lo) ** 2 + (wa.hi - wa.p) ** 2);
  const hi = diff + Math.sqrt((wb.hi - wb.p) ** 2 + (wa.p - wa.lo) ** 2);
  return { diff, lo, hi, a: wa, b: wb };
}

function logChoose(n, k) {
  let s = 0;
  for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i);
  return s;
}

/** Exact two-sided sign test: wins out of non-tied pairs, p=0.5 under H0. */
export function signTest(wins, nonTies) {
  if (!Number.isInteger(wins) || !Number.isInteger(nonTies) || nonTies < 0 || wins < 0 || wins > nonTies) {
    throw new RangeError(`need integers 0 <= wins <= nonTies; got ${wins}/${nonTies}`);
  }
  if (nonTies === 0) return { wins, nonTies, p: 1 };
  const tail = Math.min(wins, nonTies - wins);
  let sum = 0;
  for (let k = 0; k <= tail; k++) sum += Math.exp(logChoose(nonTies, k) - nonTies * Math.LN2);
  return { wins, nonTies, p: Math.min(1, 2 * sum) };
}

/** Inverse normal CDF (Acklam's approximation, |error| < 1.15e-9). */
export function normQuantile(p) {
  if (!(p > 0 && p < 1)) throw new RangeError("p must be in (0,1)");
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.383577518672690e2, -3.066479806614716e1, 2.506628277459239e0];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838e0, -2.549732539343734e0, 4.374664141464968e0, 2.938163982698783e0];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996e0, 3.754408661907416e0];
  const plow = 0.02425, phigh = 1 - plow;
  let q, r;
  if (p < plow) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
  if (p > phigh) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
  q = p - 0.5; r = q * q;
  return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5]) * q / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
}

/** Views needed per version to detect p1 -> p2 (two-proportion, normal approx). */
export function sampleSizePerGroup(p1, p2, alpha = 0.05, power = 0.8) {
  if (!(p1 > 0 && p1 < 1 && p2 > 0 && p2 < 1) || p1 === p2) throw new RangeError("need distinct p1,p2 in (0,1)");
  const za = normQuantile(1 - alpha / 2), zb = normQuantile(power);
  const pbar = (p1 + p2) / 2;
  const n = ((za * Math.sqrt(2 * pbar * (1 - pbar)) + zb * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) ** 2) / ((p2 - p1) ** 2);
  return Math.ceil(n);
}

export function median(xs) {
  if (!xs.length) return null;
  const s = [...xs].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const pool = (pairs, key) => pairs.reduce(
  (acc, pr) => ({ viewed: acc.viewed + pr[key].viewed, total: acc.total + pr[key].total }),
  { viewed: 0, total: 0 });

/**
 * Analyse matched pairs. Each pair: {a:{viewed,total,apv?}, b:{viewed,total,apv?}}
 * viewed/total = viewed vs swiped-away counts; apv = average % viewed (0-100+).
 * Verdict is deliberately hard to earn: PROVEN_ENOUGH needs >=4 non-tied pairs,
 * sign-test p<0.05 AND a difference interval excluding zero, all agreeing.
 */
export function analyzePairs(pairs) {
  if (!Array.isArray(pairs) || pairs.length === 0) throw new RangeError("need at least one pair");
  for (const pr of pairs) { checkCount(pr.a.viewed, pr.a.total); checkCount(pr.b.viewed, pr.b.total); }
  const pooledA = pool(pairs, "a"), pooledB = pool(pairs, "b");
  const ci = differenceCI(pooledA, pooledB);
  let winsB = 0, winsA = 0, ties = 0;
  for (const pr of pairs) {
    const ra = pr.a.viewed / pr.a.total, rb = pr.b.viewed / pr.b.total;
    if (rb > ra) winsB++; else if (ra > rb) winsA++; else ties++;
  }
  const sign = signTest(Math.max(winsA, winsB), winsA + winsB);
  const apvA = median(pairs.map(p => p.a.apv).filter(Number.isFinite));
  const apvB = median(pairs.map(p => p.b.apv).filter(Number.isFinite));
  const direction = ci.diff > 0 ? "B" : ci.diff < 0 ? "A" : "none";
  const pairDirection = winsB > winsA ? "B" : winsA > winsB ? "A" : "none";
  let verdict = "NOT_PROVEN_YET";
  if (sign.nonTies >= 4 && sign.p < 0.05 && direction !== "none" && direction === pairDirection &&
      (ci.lo > 0 || ci.hi < 0)) verdict = "PROVEN_ENOUGH";
  else if (direction !== "none" && direction === pairDirection && sign.nonTies >= 3) verdict = "LEANING";
  return {
    pairs: pairs.length, pooledA, pooledB, ci, winsA, winsB, ties, sign,
    medianApvA: apvA, medianApvB: apvB, direction, verdict,
    warnings: ["confounded", "peeking"],
  };
}

/** Parse CSV rows: pair,a_viewed,a_total,b_viewed,b_total[,a_apv,b_apv] */
export function parsePairsCsv(text) {
  const rows = text.trim().split(/\r?\n/).filter(r => r.trim() && !r.trim().startsWith("#"));
  const start = /a_viewed/i.test(rows[0] || "") ? 1 : 0;
  return rows.slice(start).map((row, i) => {
    const f = row.split(",").map(s => s.trim());
    const nums = f.slice(1).map(Number);
    if (f.length < 5 || nums.slice(0, 4).some(v => !Number.isFinite(v))) {
      throw new RangeError(`bad CSV row ${i + start + 1}: ${row}`);
    }
    return {
      label: f[0],
      a: { viewed: nums[0], total: nums[1], apv: nums[4] },
      b: { viewed: nums[2], total: nums[3], apv: nums[5] },
    };
  });
}
