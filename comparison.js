'use strict';

// Compare event frequencies. A missing pattern has a count of zero.
function compare(before, after) {
  if (!before.total || !after.total) throw new Error('Both windows need at least one event.');
  const index = report => new Map(report.groups.map(row => [row.key, row.count]));
  const past = index(before);
  const now = index(after);
  const patterns = new Set([...past.keys(), ...now.keys()]);
  return Array.from(patterns, key => {
    const oldCount = past.get(key) ?? 0;
    const count = now.get(key) ?? 0;
    const difference = count * before.total - oldCount * after.total;
    const delta = 1000 * difference / (before.total * after.total);
    const change = !oldCount ? 'New' : !count ? 'Absent' :
      difference > 0 ? 'Higher' : difference < 0 ? 'Lower' : 'Stable';
    return {key, oldCount, count, delta, change};
  }).sort((a, b) => b.delta - a.delta || a.key.localeCompare(b.key));
}

function compact(report) {
  return {
    total: report.total,
    unknown: report.unknown,
    groups: report.groups.map(({key, count}) => ({key, count}))
  };
}

if (typeof module !== 'undefined') module.exports = {compare, compact};
