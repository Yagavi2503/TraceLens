'use strict';
(() => {
  const get = id => document.getElementById(id);
  const input = get('spanInput'), status = get('spanStatus'), result = get('spanResults');
  const sample = [
    {traceId:'checkout',spanId:'root',name:'Checkout',service:'api',startMs:0,endMs:180},
    {traceId:'checkout',spanId:'db',parentSpanId:'root',name:'Query inventory',service:'database',startMs:20,endMs:95},
    {traceId:'checkout',spanId:'tax',parentSpanId:'root',name:'Estimate tax',service:'tax',startMs:40,endMs:120}
  ].map(x=>JSON.stringify(x)).join('\n');
  let token=0;
  function analyze() {
    result.replaceChildren();
    try {
      const report=inspectSpans(input.value);
      status.textContent=report.spanCount+' spans across '+report.traceCount+' traces. Showing up to 100 traces.';
      for (const trace of report.traces.slice(0,100)) {
        const card=document.createElement('article'); card.className='row';
        const title=document.createElement('b');
        title.textContent=trace.traceId+' · '+trace.observedMs.toFixed(2)+' ms observed · '+trace.spanCount+' spans';
        const detail=document.createElement('p');
        detail.textContent=trace.complete ? 'Structurally consistent observed trace. Longest self-time estimates:'
          : 'Incomplete or inconsistent: '+trace.roots+' roots, '+trace.missingParents+' missing parents, '+
            trace.outsideParent+' out-of-parent intervals, '+trace.cycles+' cycles. Self time withheld.';
        card.append(title,detail);
        for(const item of trace.longestSelf) {
          const line=document.createElement('div');
          line.textContent=item.service+' / '+item.name+' · '+item.selfMs.toFixed(2)+' ms self / '+item.durationMs.toFixed(2)+' ms total';
          card.append(line);
        }
        result.append(card);
      }
    } catch (e) { status.textContent=e.message; }
  }
  get('spanRun').onclick=()=>{token++;analyze();};
  get('spanSample').onclick=()=>{token++;input.value=sample;analyze();};
  get('spanClear').onclick=()=>{token++;input.value='';get('spanFile').value='';result.replaceChildren();status.textContent='Cleared.';};
  input.oninput=()=>{token++;result.replaceChildren();status.textContent='Input changed. Analyze to update.';};
  get('spanFile').onchange=async event=>{
    const current=++token, file=event.target.files[0];
    if(!file)return;
    if(file.size>2*1024*1024){status.textContent='File exceeds 2 MiB.';return;}
    try {const text=await file.text();if(current===token){input.value=text;analyze();}}
    catch {if(current===token)status.textContent='Could not read file.';}
  };
})();
