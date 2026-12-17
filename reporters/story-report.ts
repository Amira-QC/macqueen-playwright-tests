import fs from 'node:fs';
import path from 'node:path';
import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import { classify } from './tc-report';
import { STORIES, JIRA_BROWSE } from '../tests/revamp/stories';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { writeReportPdf } = require('../scripts/report-pdf.js') as { writeReportPdf: (root?: string, html?: string, pdf?: string) => Promise<string> };
type Change = { id: string; story: string; area: string; check: string; project: string; before?: string; now?: string; note?: string };
type Diff = { previous: string; current: string; newFailures: Change[]; fixed: Change[]; changed: Change[]; added: Change[]; removed: Change[]; all: Change[] };
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { compareRuns, latestRuns } = require('../scripts/revamp-compare.js') as {
  compareRuns: (prev: unknown, curr: unknown) => Diff;
  latestRuns: (dir?: string) => string[];
};

/**
 * Revamp (new design) report: one row per acceptance-criterion test, grouped by Jira story.
 * Every run is saved to reports/revamp/history/<timestamp>.json and compared with the previous run,
 * so a regression run shows what changed (new failures, fixed, added/removed checks).
 * Output: reports/revamp/revamp-report.html, .csv, .pdf and reports/revamp/history/*.json
 */
type Status = 'Passed' | 'Failed' | 'Known bug' | 'Blocked' | 'Needs test data' | 'Manual' | 'Not run';
type Row = { id: string; story: string; area: string; check: string; project: string; status: Status; note: string; duration: number; retries: number };

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'reports', 'revamp');
const ORDER: Status[] = ['Failed', 'Known bug', 'Blocked', 'Needs test data', 'Manual', 'Passed', 'Not run'];
const COLOR: Record<Status, string> = {
  Passed: '#1a7f37', Failed: '#cf222e', 'Known bug': '#bc4c00', Blocked: '#8250df',
  'Needs test data': '#0969da', Manual: '#57606a', 'Not run': '#8c959f',
};
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export default class StoryReporter implements Reporter {
  private rows = new Map<string, Row>();
  private started = new Date();

  onTestEnd(test: TestCase, result: TestResult) {
    const m = test.title.match(/^(B2C-\d+) \| (.+?) \| (.+?)(?: @.*)?$/);
    if (!m) return;
    const project = test.parent.project()?.name ?? '';
    const id = `${project} › ${test.title.replace(/ @.*$/, '')}`;
    const { status, note } = classify(test, result);
    this.rows.set(id, { id, story: m[1], area: m[2], check: m[3], project, status, note, duration: result.duration, retries: result.retry });
  }

  async onEnd(result: FullResult) {
    if (this.rows.size === 0) return; // nothing ran (e.g. --list): keep the previous report
    const rows = [...this.rows.values()].sort((a, b) => a.story.localeCompare(b.story) || a.id.localeCompare(b.id));
    fs.mkdirSync(path.join(OUT, 'history'), { recursive: true });

    // 1. save this run for later comparisons
    const stamp = this.started.toISOString().replace(/[:.]/g, '-');
    const run = { startedAt: this.started.toISOString(), status: result.status, results: rows.map(({ id, story, area, check, project, status, note }) => ({ id, story, area, check, project, status, note })) };
    fs.writeFileSync(path.join(OUT, 'history', `${stamp}.json`), JSON.stringify(run, null, 1));

    // 2. compare with the previous run
    const [prevFile] = latestRuns(path.join(OUT, 'history')).filter(f => !f.endsWith(`${stamp}.json`));
    const diff = prevFile ? compareRuns(JSON.parse(fs.readFileSync(prevFile, 'utf8')), run) : null;

    // 3. CSV
    const csvEsc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    fs.writeFileSync(path.join(OUT, 'revamp-report.csv'), '﻿' + ['Story,Area,Check,Project,Status,Notes,Duration (s),Retries']
      .concat(rows.map(r => [r.story, r.area, r.check, r.project, r.status, r.note, (r.duration / 1000).toFixed(1), r.retries].map(csvEsc).join(',')))
      .join('\n'));

    // 4. HTML
    const count = (s: Status, rs = rows) => rs.filter(r => r.status === s).length;
    const executed = count('Passed') + count('Failed') + count('Known bug');
    const passRate = executed ? Math.round((count('Passed') / executed) * 100) : 0;
    const tiles = ORDER.filter(s => count(s)).map(s => `<button class="tile" data-s="${s}" style="--c:${COLOR[s]}"><span>${count(s)}</span>${s}</button>`).join('');
    const storyRows = STORIES.map(s => {
      const rs = rows.filter(r => r.story === s.key);
      const overall: Status = !rs.length ? 'Not run' : ORDER.find(st => count(st, rs) > 0)!;
      return `<tr><td class="id"><a href="${JIRA_BROWSE}${s.key}">${s.key}</a></td><td>${esc(s.title)}<div class="exp">${esc(s.epic)} · Jira: ${esc(s.jiraStatus)}</div></td>
        <td><span class="pill" style="--c:${COLOR[overall]}">${overall}</span></td>${ORDER.map(st => `<td class="n">${count(st, rs) || ''}</td>`).join('')}<td class="n"><b>${rs.length}</b></td></tr>`;
    }).join('');
    const body = rows.map(r => `<tr data-s="${r.status}"><td class="id">${r.story}</td><td>${esc(r.area)}</td><td>${esc(r.check)}</td><td>${r.project}</td>
      <td><span class="pill" style="--c:${COLOR[r.status]}">${r.status}</span></td><td class="note">${esc(r.note)}</td></tr>`).join('');
    const diffHtml = !diff ? '<p class="sub">First run: nothing to compare yet.</p>' : `
<p class="sub">Compared with the run of ${new Date(diff.previous).toLocaleString('en-GB')}.</p>
<div class="kpi"><div>New failures <b style="color:#cf222e">${diff.newFailures.length}</b></div><div>Fixed <b style="color:#1a7f37">${diff.fixed.length}</b></div>
<div>Other status changes <b>${diff.changed.length}</b></div><div>Added checks <b>${diff.added.length}</b></div><div>Removed checks <b>${diff.removed.length}</b></div></div>
${diff.all.length ? `<table><tr><th>Story</th><th>Check</th><th>Before</th><th>Now</th><th>Notes now</th></tr>${diff.all.map(c =>
  `<tr><td class="id">${c.story}</td><td>${esc(c.area)} — ${esc(c.check)}<div class="exp">${c.project}</div></td><td>${c.before ?? '—'}</td><td><b>${c.now ?? '—'}</b></td><td class="note">${esc(c.note ?? '')}</td></tr>`).join('')}</table>`
  : '<p class="sub">No changes since the previous run.</p>'}`;

    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MacQueen — New Design (Revamp) Report</title><style>
:root{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#1f2328;background:#f6f8fa}
body{margin:0;padding:32px;max-width:1280px;margin-inline:auto}a{color:#0969da}
h1{margin:0 0 4px;font-size:24px}h2{font-size:17px;margin:32px 0 12px}.sub{color:#57606a;margin:0 0 16px}
.tiles{display:flex;gap:12px;flex-wrap:wrap}.tile{border:1px solid #d0d7de;border-left:5px solid var(--c);background:#fff;border-radius:8px;padding:12px 16px;min-width:130px;text-align:left;cursor:pointer;font:inherit;color:#57606a}
.tile span{display:block;font-size:26px;font-weight:700;color:var(--c)}.tile.on{outline:2px solid var(--c)}
.kpi{display:flex;gap:24px;margin:12px 0 16px;color:#57606a;flex-wrap:wrap}.kpi b{color:#1f2328;font-size:18px}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #d0d7de;border-radius:8px;overflow:hidden;font-size:14px}
th,td{padding:8px 10px;border-bottom:1px solid #eaeef2;text-align:left;vertical-align:top}th{background:#f6f8fa;font-weight:600}
td.n{text-align:center}.id{font-family:ui-monospace,monospace;white-space:nowrap}.exp{color:#57606a;font-size:12px;margin-top:4px}
.note{color:#57606a;font-size:13px;max-width:380px}.pill{display:inline-block;padding:2px 8px;border-radius:12px;color:#fff;background:var(--c);font-size:12px;white-space:nowrap}
input{padding:8px 10px;border:1px solid #d0d7de;border-radius:6px;width:280px;font:inherit;margin-bottom:12px}
@media print{body{padding:0;max-width:none}input{display:none}tr{break-inside:avoid}h2{break-after:avoid}}
</style></head><body>
<h1>MacQueen — New Design (Revamp) Report</h1>
<p class="sub">v5.macqueen.co · ${this.started.toLocaleString('en-GB')} · ${rows.length} checks across ${new Set(rows.map(r => r.story)).size} stories · run status: ${result.status}</p>
<div class="tiles">${tiles}</div>
<div class="kpi"><div>Executed <b>${executed}</b> / ${rows.length}</div><div>Pass rate (of executed) <b>${passRate}%</b></div></div>
<h2>Changes since the previous run</h2>${diffHtml}
<h2>By story</h2>
<table><tr><th>Story</th><th>Title</th><th>Overall</th>${ORDER.map(s => `<th class="n">${s}</th>`).join('')}<th class="n">Total</th></tr>${storyRows}</table>
<h2>Checks</h2><input id="q" placeholder="Filter by story, area or text…">
<table id="t"><thead><tr><th>Story</th><th>Area</th><th>Check (acceptance criterion)</th><th>Project</th><th>Status</th><th>Notes</th></tr></thead><tbody>${body}</tbody></table>
<script>
const rows=[...document.querySelectorAll('#t tbody tr')];let on=null;
document.querySelectorAll('.tile').forEach(b=>b.onclick=()=>{on=on===b.dataset.s?null:b.dataset.s;document.querySelectorAll('.tile').forEach(x=>x.classList.toggle('on',x.dataset.s===on));f()});
document.getElementById('q').oninput=f;function f(){const q=document.getElementById('q').value.toLowerCase();rows.forEach(r=>r.hidden=(on&&r.dataset.s!==on)||(q&&!r.innerText.toLowerCase().includes(q)))}
</script></body></html>`;
    fs.writeFileSync(path.join(OUT, 'revamp-report.html'), html);
    try { await writeReportPdf(ROOT, 'reports/revamp/revamp-report.html', 'reports/revamp/revamp-report.pdf'); } catch (e) { console.warn('PDF export failed:', (e as Error).message); }
    console.log(`\nRevamp report: reports/revamp/revamp-report.html + .pdf  (${ORDER.map(s => `${s}: ${count(s)}`).join(', ')})`
      + (diff ? `\nSince previous run: ${diff.newFailures.length} new failures, ${diff.fixed.length} fixed, ${diff.changed.length} other changes, ${diff.added.length} added, ${diff.removed.length} removed` : ''));
  }
}
