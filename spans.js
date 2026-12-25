'use strict';
// Normalized NDJSON input. All intervals are milliseconds on a common clock.
const SPAN_LIMIT = 10000;
const SPAN_BYTES = 2 * 1024 * 1024;

function inspectSpans(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > SPAN_BYTES)
    throw Error('Trace input exceeds 2 MiB.');
  const lines = text.split(/\r?\n/).filter(line => line.trim());
  if (!lines.length || lines.length > SPAN_LIMIT) throw Error('Enter 1–10,000 spans.');
  const traces = new Map();
  const id = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
  const label = value => typeof value === 'string' && value.length > 0 && value.length <= 200;
  for (let i = 0; i < lines.length; i++) {
    let s;
    try { s = JSON.parse(lines[i]); } catch { throw Error('Invalid JSON on record ' + (i + 1)); }
    if (!s || !id(s.traceId) || !id(s.spanId) ||
        (!(s.parentSpanId == null || s.parentSpanId === '') && !id(s.parentSpanId)) ||
        !label(s.name) || !label(s.service) || !Number.isFinite(s.startMs) ||
        !Number.isFinite(s.endMs) || s.startMs < 0 || s.endMs < s.startMs ||
        s.endMs > Number.MAX_SAFE_INTEGER)
      throw Error('Invalid span on record ' + (i + 1));
    const trace = traces.get(s.traceId) || new Map();
    if (trace.has(s.spanId)) throw Error('Duplicate span ID on record ' + (i + 1));
    trace.set(s.spanId, {spanId:s.spanId,parentSpanId:s.parentSpanId || null,name:s.name,
      service:s.service,startMs:s.startMs,endMs:s.endMs,children:[]});
    traces.set(s.traceId,trace);
  }
  const reports = [];
  for (const [traceId, spans] of traces) {
    let roots=0, missingParents=0, outsideParent=0, cycles=0;
    let start=Infinity, end=-Infinity;
    for (const s of spans.values()) {
      start=Math.min(start,s.startMs); end=Math.max(end,s.endMs);
      if (!s.parentSpanId) { roots++; continue; }
      const p=spans.get(s.parentSpanId);
      if (!p) { missingParents++; continue; }
      p.children.push(s);
      if (s.startMs < p.startMs || s.endMs > p.endMs) outsideParent++;
    }
    // Iterative parent-chain traversal, O(n), including very deep spans.
    const done=new Set();
    for (const first of spans.values()) {
      const path=new Set();
      let node=first;
      while (node && !done.has(node.spanId)) {
        if (path.has(node.spanId)) { cycles++; break; }
        path.add(node.spanId);
        node=spans.get(node.parentSpanId);
      }
      for (const key of path) done.add(key);
    }
    const complete = roots === 1 && !missingParents && !outsideParent && !cycles;
    const ranked=[];
    if (complete) {
      for (const s of spans.values()) {
        // Union of direct child intervals, avoiding double-counting parallel work.
        const intervals=s.children.map(c=>[c.startMs,c.endMs]).sort((a,b)=>a[0]-b[0]);
        let covered=0, cursor=s.startMs;
        for (const [lo,hi] of intervals) {
          covered+=Math.max(0,hi-Math.max(lo,cursor));
          cursor=Math.max(cursor,hi);
        }
        ranked.push({spanId:s.spanId,name:s.name,service:s.service,
          durationMs:s.endMs-s.startMs,selfMs:Math.max(0,s.endMs-s.startMs-covered)});
      }
      ranked.sort((a,b)=>b.selfMs-a.selfMs || b.durationMs-a.durationMs || a.spanId.localeCompare(b.spanId));
    }
    reports.push({traceId,spanCount:spans.size,observedMs:end-start,roots,missingParents,
      outsideParent,cycles,complete,longestSelf:ranked.slice(0,10)});
  }
  reports.sort((a,b)=>b.observedMs-a.observedMs || a.traceId.localeCompare(b.traceId));
  return {spanCount:lines.length,traceCount:reports.length,traces:reports};
}

if (typeof module !== 'undefined') module.exports={inspectSpans};
