'use strict';
const assert=require('node:assert/strict');
const {inspectSpans}=require('./spans');
const s=(spanId,parentSpanId,startMs,endMs,traceId='t')=>({traceId,spanId,parentSpanId,startMs,endMs,service:'svc',name:spanId});
const run=rows=>inspectSpans(rows.map(x=>JSON.stringify(x)).join('\n'));
let t=run([s('root',null,0,100),s('a','root',10,60),s('b','root',40,80)]).traces[0];
assert.equal(t.observedMs,100);
assert.equal(t.longestSelf.find(x=>x.spanId==='root').selfMs,30);
assert.equal(t.complete,true);
assert.equal(run([s('root',null,0,10),s('root',null,4,30,'t2')]).traceCount,2);
for(const rows of [[s('a','unknown',0,1)],[s('a','b',0,1),s('b','a',0,1)],
  [s('root',null,0,1),s('a','root',0,2)],[s('a',null,0,1),s('b',null,0,1)]]){
  const result=run(rows).traces[0];assert.equal(result.complete,false);assert.deepEqual(result.longestSelf,[]);
}
assert.throws(()=>run([s('root',null,0,1),s('root',null,0,1)]),/Duplicate/);
assert.throws(()=>run([s('root',null,2,1)]),/Invalid span/);
assert.throws(()=>inspectSpans('not JSON'),/Invalid JSON/);
assert.throws(()=>inspectSpans('x'.repeat(2*1024*1024+1)),/exceeds/);
const deep=Array.from({length:5000},(_,i)=>s('s'+i,i?'s'+(i-1):null,0,100));
assert.equal(run(deep).traces[0].complete,true);
console.log('Trace span tests passed (parallel intervals, inconsistent trees, input validation, deep nesting).');
