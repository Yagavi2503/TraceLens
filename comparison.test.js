const assert = require('node:assert/strict');
const analyze = require('./analyze');
const {compare, compact} = require('./comparison');
const baseline = compact(analyze('INFO ok\nERROR id=1 timeout\nWARN disk\nINFO ok'));
const current = analyze('ERROR id=2 timeout\nERROR id=3 timeout\nERROR other\n' + 'INFO ok\n'.repeat(5));
const rows = compare(baseline, current);
assert.deepEqual(rows.map(r => r.change), ['New', 'Stable', 'Absent']);
assert.deepEqual(rows.map(r => r.delta), [125, 0, -250]);
assert(!JSON.stringify(baseline).includes('id=1'));
assert.throws(() => compare(baseline, analyze('')));
const single = compare(baseline, analyze('ERROR id=9 timeout'));
assert.equal(single[0].change, 'Higher');
assert.equal(single[0].delta, 750);

// Exact tests and multiple-comparison-aware evidence.
const {fisher, logFactorials, adjustHolm} = require('./comparison');
const textbook = fisher(logFactorials(24), 1, 10, 11, 14);
assert(Math.abs(textbook - 0.0027594561852200836) < 1e-10);
assert(Math.abs(fisher(logFactorials(24), 11, 14, 1, 10) - textbook) < 1e-10);
assert.equal(fisher(logFactorials(10), 0, 5, 0, 5), 1);
const mk = (total, ...groups) => ({total, unknown:0, groups:groups.map(([key,count]) => ({key,count}))});
const tiny = compare(mk(5), mk(5,['new', 2]));
assert.equal(tiny[0].delta, 400);
assert.equal(tiny[0].evidence, 'Inconclusive');
const strong = compare(mk(1000,['slow',10]), mk(1000,['slow',100]));
assert.equal(strong[0].evidence, 'Supported change');
assert(strong[0].adjustedP < 0.05);
const stable = compare(mk(100,['warning',10]),mk(200,['warning',20]));
assert.equal(stable[0].evidence,'Stable');
assert.equal(stable[0].adjustedP,1);
const tinyEffect = compare(mk(100000,['slow',100]),mk(100000,['slow',300]));
assert.equal(tinyEffect[0].evidence,'Supported small change');
const ps = [{key:'a',pValue:.01},{key:'b',pValue:.03},{key:'c',pValue:.04}];
adjustHolm(ps);
assert.deepEqual(ps.map(r=>r.adjustedP),[.03,.06,.06]);
const many = compare(mk(100,['same',20]),mk(100,['same',20],['new',5]));
const item=many.find(x=>x.key==='new');
assert(item.adjustedP>=item.pValue);
for(const bad of [mk(5,['duplicate',1],['duplicate',1]),mk(5,['big',6]),mk(5,['negative',-1]),mk(99999999)]) {
  assert.throws(()=>compare(bad,mk(5)));
}
console.log('Exact test, sparse-window, effect-size, multiplicity and invalid-baseline checks passed.');
