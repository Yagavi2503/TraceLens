'use strict';

// The pooled window is bounded by the product's input limit. Invalid persisted
// baselines are rejected rather than allowing arbitrary allocations.
const MAX_WINDOW_EVENTS = 2097152;
const DEFAULT_ALPHA = 0.05;
const DEFAULT_MIN_DELTA = 5; // occurrences per 1,000 events; not a universal SLO

function indexReport(report) {
  if (!report || !Number.isSafeInteger(report.total) || report.total < 1 ||
      report.total > MAX_WINDOW_EVENTS || !Array.isArray(report.groups)) {
    throw new Error('Both windows need a valid, bounded nonempty report.');
  }
  const map = new Map();
  let total = 0;
  for (const {key, count} of report.groups) {
    if (typeof key !== 'string' || !key || !Number.isSafeInteger(count) ||
        count < 1 || map.has(key) || (total += count) > report.total) {
      throw new Error('Invalid pattern counts. Analyze both windows again.');
    }
    map.set(key, count);
  }
  return map;
}

function logFactorials(n) {
  const result = new Float64Array(n + 1);
  for (let i = 2; i <= n; i++) result[i] = result[i - 1] + Math.log(i);
  return result;
}

function logChoose(logs, n, k) {
  return logs[n] - logs[k] - logs[n - k];
}

function logAdd(a, b) {
  if (a === -Infinity) return b;
  if (b === -Infinity) return a;
  const max = Math.max(a, b);
  return max + Math.log1p(Math.exp(Math.min(a, b) - max));
}

// Fisher's probability-ordering two-sided exact test. Condition on the pooled
// total of one pattern and the sizes of both samples. No large-sample z-test.
function fisher(logs, beforeCount, beforeTotal, afterCount, afterTotal) {
  const pooled = beforeCount + afterCount;
  const n = beforeTotal + afterTotal;
  const lo = Math.max(0, pooled - afterTotal);
  const hi = Math.min(beforeTotal, pooled);
  function logWeight(x) {
    return logChoose(logs, beforeTotal, x) +
      logChoose(logs, afterTotal, pooled - x) - logChoose(logs, n, pooled);
  }
  const observed = logWeight(beforeCount);
  let tail = -Infinity, mass = -Infinity;
  for (let x = lo; x <= hi; x++) {
    const weight = logWeight(x);
    mass = logAdd(mass, weight);
    // Include tied tables and tolerate roundoff conservatively.
    if (weight <= observed + 1e-7) tail = logAdd(tail, weight);
  }
  return Math.min(1, Math.exp(tail - mass));
}

function adjustHolm(rows) {
  const ordered = [...rows].sort((a, b) => a.pValue - b.pValue || a.key.localeCompare(b.key));
  let previous = 0;
  ordered.forEach((row, i) => {
    previous = Math.max(previous, Math.min(1, row.pValue * (ordered.length - i)));
    row.adjustedP = previous;
  });
}

function compare(before, after, options = {}) {
  const alpha = options.alpha ?? DEFAULT_ALPHA;
  const minDelta = options.minDelta ?? DEFAULT_MIN_DELTA;
  if (!Number.isFinite(alpha) || alpha <= 0 || alpha >= 1 ||
      !Number.isFinite(minDelta) || minDelta < 0 || minDelta > 1000) {
    throw new Error('Invalid evidence settings.');
  }
  const past = indexReport(before);
  const now = indexReport(after);
  const patterns = new Set([...past.keys(), ...now.keys()]);
  if (!patterns.size) return [];
  const logs = logFactorials(before.total + after.total);
  const rows = Array.from(patterns, key => {
    const oldCount = past.get(key) ?? 0;
    const count = now.get(key) ?? 0;
    const difference = count * before.total - oldCount * after.total;
    const delta = 1000 * difference / (before.total * after.total);
    const change = !oldCount ? 'New' : !count ? 'Absent' :
      difference > 0 ? 'Higher' : difference < 0 ? 'Lower' : 'Stable';
    return {key, oldCount, count, delta, change,
      pValue: fisher(logs, oldCount, before.total, count, after.total)};
  });
  // Include all observed patterns, even stable ones hidden by the UI.
  adjustHolm(rows);
  for (const row of rows) {
    row.evidence = row.change === 'Stable' ? 'Stable' :
      row.adjustedP > alpha ? 'Inconclusive' :
      Math.abs(row.delta) < minDelta ? 'Supported small change' : 'Supported change';
  }
  return rows.sort((a, b) => b.delta - a.delta || a.key.localeCompare(b.key));
}

function compact(report) {
  return {
    total: report.total,
    unknown: report.unknown,
    groups: report.groups.map(({key, count}) => ({key, count}))
  };
}

if (typeof module !== 'undefined') module.exports = {compare, compact, logFactorials, fisher, adjustHolm};
