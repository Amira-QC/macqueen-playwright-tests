// Compares two revamp runs (reports/revamp/history/*.json) and prints what changed.
// Usage:
//   npm run revamp:compare                      -> latest run vs the one before it
//   npm run revamp:compare -- <old.json> <new.json>
//   npm run revamp:compare -- --list            -> list saved runs
const fs = require('node:fs');
const path = require('node:path');

const HISTORY = path.join(__dirname, '..', 'reports', 'revamp', 'history');
const BAD = new Set(['Failed']);

/** History files, newest first. */
function latestRuns(dir = HISTORY) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().reverse().map(f => path.join(dir, f));
}

/** Diff of two runs: { previous, current, newFailures, fixed, changed, added, removed, all }. */
function compareRuns(prev, curr) {
  const before = new Map(prev.results.map(r => [r.id, r]));
  const now = new Map(curr.results.map(r => [r.id, r]));
  const row = (id, b, n) => ({ id, story: (n ?? b).story, area: (n ?? b).area, check: (n ?? b).check, project: (n ?? b).project, before: b?.status, now: n?.status, note: n?.note });
  const newFailures = [], fixed = [], changed = [], added = [], removed = [];
  for (const [id, n] of now) {
    const b = before.get(id);
    if (!b) { added.push(row(id, undefined, n)); continue; }
    if (b.status === n.status) continue;
    if (BAD.has(n.status)) newFailures.push(row(id, b, n));
    else if (BAD.has(b.status) && n.status === 'Passed') fixed.push(row(id, b, n));
    else changed.push(row(id, b, n));
  }
  for (const [id, b] of before) if (!now.has(id)) removed.push(row(id, b, undefined));
  return { previous: prev.startedAt, current: curr.startedAt, newFailures, fixed, changed, added, removed, all: [...newFailures, ...fixed, ...changed, ...added, ...removed] };
}

module.exports = { compareRuns, latestRuns };

if (require.main === module) {
  const args = process.argv.slice(2);
  const runs = latestRuns();
  if (args[0] === '--list') {
    runs.forEach((f, i) => { const r = JSON.parse(fs.readFileSync(f, 'utf8')); console.log(`${i === 0 ? '*' : ' '} ${path.basename(f)}  ${r.results.length} checks`); });
    process.exit(0);
  }
  const [oldFile, newFile] = args.length >= 2 ? args : [runs[1], runs[0]];
  if (!oldFile || !newFile) { console.error('Need two saved runs in reports/revamp/history (run `npm run revamp` twice).'); process.exit(1); }
  const d = compareRuns(JSON.parse(fs.readFileSync(oldFile, 'utf8')), JSON.parse(fs.readFileSync(newFile, 'utf8')));
  console.log(`Comparing ${d.previous}  ->  ${d.current}`);
  for (const [title, list] of [['New failures', d.newFailures], ['Fixed', d.fixed], ['Other status changes', d.changed], ['Added checks', d.added], ['Removed checks', d.removed]]) {
    console.log(`\n${title}: ${list.length}`);
    for (const c of list) console.log(`  ${c.story} | ${c.area} | ${c.check} [${c.project}]  ${c.before ?? '—'} -> ${c.now ?? '—'}${c.note ? `  (${c.note.slice(0, 120)})` : ''}`);
  }
}
