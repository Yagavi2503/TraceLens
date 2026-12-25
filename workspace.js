'use strict';
const $ = id => document.getElementById(id);
const sample = `12:00 INFO api ready
12:01 ERROR checkout timeout request_id=435 3001ms
12:02 WARN disk space below threshold
{"level":"ERROR","message":"checkout timeout request_id=457 3512ms"}
12:05 INFO queue drained`;
const previous = 'INFO ready\nINFO ok\nWARN disk space below threshold\nINFO ok\nINFO ok';
let report, lastInput;
let saved;
let example = false;
let version = 0;

function row(container, title, detail) {
  const entry = document.createElement('div');
  entry.className = 'row';
  const heading = document.createElement('b');
  heading.textContent = title;
  const text = document.createElement('div');
  text.textContent = detail;
  entry.append(heading, text);
  $(container).append(entry);
}

function patterns() {
  const severity = $('filter').value;
  const query = $('query').value.toLowerCase();
  const groups = report.groups.filter(group =>
    (severity === 'All' || group.category === severity) && group.key.toLowerCase().includes(query));
  $('report').replaceChildren();
  for (const group of groups.slice(0, 100)) {
    row('report', group.count + ' × ' + group.key, 'First event ' + group.first + ' · ' + group.hint);
  }
  $('filterSummary').textContent = groups.length + ' patterns · showing up to 100';
  $('status').textContent = groups.length + ' patterns · up to 100 shown · ' + report.unknown + ' unrecognized events';
}

function diff() {
  $('changes').replaceChildren();
  const base = example ? analyze(previous) : saved;
  if (!base || !report.total) {
    $('notice').textContent = base ? 'Analyze another log to compare.' :
      'No baseline selected. Saved patterns may contain sensitive values.';
    return;
  }
  const label = example ? 'Sample baseline' : 'Local baseline';
  $('notice').textContent = label + ' · ' + base.total + ' events (' + base.unknown +
    ' unrecognized) compared with ' + report.total + ' current events · up to 100 changes';
  let changes;
  try {
    changes = compare(base, report).filter(item => item.change !== 'Stable');
  } catch {
    $('notice').textContent = 'Invalid baseline or input. Forget the saved baseline, then analyze both windows again.';
    return;
  }
  if (!changes.length) $('changes').textContent = 'No frequency changes.';
  for (const item of changes.slice(0, 100)) {
    const delta = (item.delta > 0 ? '+' : '') + item.delta.toFixed(2);
    row('changes', item.change + ' · ' + item.key,
      item.oldCount + ' → ' + item.count + ' occurrences · ' + delta + ' per 1,000 events' +
      ' · ' + item.evidence + ' · Holm adjusted p ' +
      (item.adjustedP < 0.0001 ? '< 0.0001' : item.adjustedP.toFixed(4)));
  }
}

function run(text, useExample = false) {
  version++;
  example = useExample;
  $('logs').value = text;
  lastInput = text;
  report = analyze(text);
  $('origin').textContent = (useExample ? 'Sample comparison' : text === sample ? 'Sample incident' : 'Current input') +
    ' · ' + report.total + ' events · ' + report.errors + ' errors · ' + report.warnings + ' warnings';
  $('cards').innerHTML = ['total', 'errors', 'warnings'].map(key =>
    `<div class="card"><small>${key}</small><strong>${report[key]}</strong></div>`).join('');
  $('filter').value = 'All';
  $('query').value = '';
  patterns();
  diff();
}

async function persist(operation) {
  const buttons = [$('baseline'), $('forget')];
  buttons.forEach(button => button.disabled = true);
  try {
    const value = operation === 'put' ? compact(report) : undefined;
    const result = await baselineStore(operation, value);
    saved = operation === 'get' ? result : value;
    if (operation !== 'get') example = false;
    diff();
  } catch {
    $('notice').textContent = 'Browser storage unavailable. Sample comparison and analysis still work.';
  } finally {
    buttons.forEach(button => button.disabled = false);
  }
}

$('baseline').onclick = () => {
  if (!report.total || $('logs').value !== lastInput) {
    $('notice').textContent = 'Analyze the current log before saving.';
    return;
  }
  if (confirm('Store normalized patterns locally? They can contain sensitive text. This replaces your previous baseline.')) persist('put');
};
$('forget').onclick = () => persist('delete');
$('example').onclick = () => run(sample, true);
$('file').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  const token = ++version;
  if (file.size > 2097152) {
    $('status').textContent = 'File exceeds 2 MiB. Previous results retained.';
    return;
  }
  try {
    const text = await file.text();
    if (token === version) run(text);
  } catch {
    $('status').textContent = 'Unable to read the selected file.';
  }
};
$('logs').oninput = () => {
  version++;
  $('status').textContent = 'Input changed. Analyze to update results.';
};
$('run').onclick = () => run($('logs').value);
$('filter').onchange = $('query').oninput = patterns;
$('clear').onclick = () => {
  $('file').value = '';
  run('');
};
$('save').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], {type: 'application/json'}));
  link.download = 'incident-summary.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
$('demo').onclick = () => run(sample);
run(sample);
persist('get');

function showScreen() {
  const name = location.hash.slice(1);
  const active = ['input', 'patterns', 'compare', 'spans'].includes(name) ? name : 'home';
  $('start').hidden = active !== 'home';
  $('origin').hidden = active === 'home';
  for (const el of document.querySelectorAll('[data-screen]')) el.hidden = el.dataset.screen !== active;
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#' + active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('hashchange', showScreen);
showScreen();
