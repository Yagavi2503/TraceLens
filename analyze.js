'use strict'
// Group volatile request identifiers while preserving HTTP status codes.
function analyze(text) {
  const groups = new Map()
  let total = 0, errors = 0, warnings = 0, unknown = 0
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue
    total++
    let message = raw.trim(), level
    if (message.startsWith('{')) {
      try {
        const data = JSON.parse(message)
        level = String(data.level || data.severity || '').toUpperCase()
        message = String(data.message ?? data.msg ?? message)
      } catch { unknown++; continue }
    } else {
      const match = /\b(ERROR|FATAL|WARN(?:ING)?|INFO|DEBUG)\b/i.exec(message)
      if (match) {
        level = match[1].toUpperCase()
        message = message.slice(match.index + level.length).replace(/^[\s:\]-]+/, '')
      }
    }
    if (!['ERROR','FATAL','WARN','WARNING','INFO','DEBUG'].includes(level)) {
      unknown++
      continue
    }
    if (level === 'DEBUG' || level === 'INFO') continue
    const severe = ['ERROR','FATAL'].includes(level)
    if (severe) errors++
    else warnings++
    const pattern = message.replace(/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi,'<uuid>')
      .replace(/\b(request_id|trace_id|id)=[\w-]+/gi,'$1=<id>')
      .replace(/\b\d+(?:\.\d+)?ms\b/g,'<ms>').replace(/\s+/g,' ').trim()
    const category = severe ? 'Error' : 'Warning'
    const key = category + ' · ' + (pattern || '(empty message)')
    const hint = /timeout|timed out/i.test(pattern) ? 'Compare upstream latency with the timeout budget.'
      : /disk|space/i.test(pattern) ? 'Review disk capacity and log retention.'
      : /refused/i.test(pattern) ? 'Check service availability and port configuration.'
      : 'Compare the first occurrence with recent releases.'
    const row = groups.get(key) || {key, category, hint, count:0, first:total}
    row.count++
    groups.set(key,row)
  }
  return {total, errors, warnings, unknown, groups:[...groups.values()].sort((a,b)=>b.count-a.count)}
}
if (typeof module !== 'undefined') module.exports = analyze
