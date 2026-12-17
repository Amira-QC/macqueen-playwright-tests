import fs from 'node:fs';
import path from 'node:path';
import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { writeReportPdf } = require('../scripts/report-pdf.js') as { writeReportPdf: (root?: string) => Promise<string> };

/**
 * Writes reports/regression-report.html and .csv: one row per test case (TC-001..TC-141),
 * including test cases that have no automated test yet.
 */
type Case = { id: string; area: string; title: string; summary: string; priority: string; expected: string };
type Status = 'Passed' | 'Failed' | 'Known bug' | 'Blocked' | 'Needs test data' | 'Manual' | 'Not run';
type Row = Case & { status: Status; note: string; duration: number; project: string; retries: number };

const ROOT = path.join(__dirname, '..');
const ORDER: Status[] = ['Failed', 'Known bug', 'Blocked', 'Needs test data', 'Manual', 'Passed', 'Not run'];
const COLOR: Record<Status, string> = {
  Passed: '#1a7f37', Failed: '#cf222e', 'Known bug': '#bc4c00', Blocked: '#8250df',
  'Needs test data': '#0969da', Manual: '#57606a', 'Not run': '#8c959f',
};

export function classify(test: TestCase, result: TestResult): { status: Status; note: string } {
  const notes = [...test.annotations, ...result.annotations];
  const find = (p: string) => notes.find(a => a.description?.startsWith(p))?.description ?? '';
  const strip = (s: string) => s.replace(/^[A-Z-]+:\s*/, '');
  if (result.status === 'skipped') {
    for (const [p, s] of [['BLOCKED', 'Blocked'], ['NEEDS-TEST-DATA', 'Needs test data'], ['MANUAL', 'Manual']] as const) {
      const d = find(p); if (d) return { status: s, note: strip(d) };
    }
    return { status: 'Not run', note: 'skipped' };
  }
  const bug = find('KNOWN-BUG');
  if (bug && test.expectedStatus === 'failed') {
    // test.fail(): a failure is the expected outcome while the bug exists
    if (result.status === 'failed' || result.status === 'timedOut') return { status: 'Known bug', note: strip(bug) };
    if (result.status === 'passed') return { status: 'Failed', note: `Bug seems FIXED (check passed) — remove knownBug(): ${strip(bug)}` };
  }
  // a passed test can still carry a SITE-BUG note (e.g. login worked only after a retry)
  if (result.status === 'passed') return { status: 'Passed', note: strip(find('SITE-BUG')) };
  const msg = (result.error?.message ?? result.status).replace(/\u001b\[[0-9;]*m/g, '').split('\n').slice(0, 3).join(' ');
  return { status: 'Failed', note: msg.slice(0, 300) };
}

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export default class TestCaseReporter implements Reporter {
  private rows = new Map<string, Row>();
  private cases: Case[] = JSON.parse(fs.readFileSync(path.join(ROOT, 'jira/test_cases.json'), 'utf8'));
  private started = new Date();

  onTestEnd(test: TestCase, result: TestResult) {
    const id = test.title.match(/^(TC-\d{3})/)?.[1];
    if (!id) return;
    // keep the final attempt; desktop (chromium) result wins over mobile for the main row
    const project = test.parent.project()?.name ?? '';
    const key = `${id}`;
    const prev = this.rows.get(key);
    if (prev && prev.project === 'chromium' && project !== 'chromium') return;
    const c = this.cases.find(x => x.id === id)!;
    const { status, note } = classify(test, result);
    this.rows.set(key, { ...c, status, note, duration: result.duration, project, retries: result.retry });
  }

  async onEnd(result: FullResult) {
    // nothing executed (e.g. `--list`): keep the previous report instead of overwriting it
    if (this.rows.size === 0) return;
    const rows: Row[] = this.cases.map(c => this.rows.get(c.id) ?? { ...c, status: 'Not run', note: 'No automated test', duration: 0, project: '', retries: 0 });
    const count = (s: Status) => rows.filter(r => r.status === s).length;
    const outDir = path.join(ROOT, 'reports');
    fs.mkdirSync(outDir, { recursive: true });

    // CSV (Excel-friendly)
    const csvEsc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = ['ID,Area,Test case,Priority,Status,Notes,Duration (s),Retries']
      .concat(rows.map(r => [r.id, r.area, r.summary, r.priority, r.status, r.note, (r.duration / 1000).toFixed(1), r.retries].map(csvEsc).join(',')))
      .join('\n');
    fs.writeFileSync(path.join(outDir, 'regression-report.csv'), '﻿' + csv);

    // HTML
    const total = rows.length;
    const executed = count('Passed') + count('Failed') + count('Known bug');
    const passRate = executed ? Math.round((count('Passed') / executed) * 100) : 0;
    const areas = [...new Set(rows.map(r => r.area))];
    const areaRows = areas.map(a => {
      const rs = rows.filter(r => r.area === a);
      return `<tr><td>${esc(a)}</td>${ORDER.map(s => `<td class="n">${rs.filter(r => r.status === s).length || ''}</td>`).join('')}<td class="n"><b>${rs.length}</b></td></tr>`;
    }).join('');
    const tiles = ORDER.filter(s => count(s)).map(s =>
      `<button class="tile" data-s="${s}" style="--c:${COLOR[s]}"><span>${count(s)}</span>${s}</button>`).join('');
    const body = rows.map(r => `<tr data-s="${r.status}">
      <td class="id">${r.id}</td><td>${esc(r.area)}</td><td>${esc(r.title)}<div class="exp">Expected: ${esc(r.expected)}</div></td>
      <td>${r.priority}</td><td><span class="pill" style="--c:${COLOR[r.status]}">${r.status}</span></td>
      <td class="note">${esc(r.note)}</td></tr>`).join('');

    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MacQueen Website — Regression Report</title><style>
:root{font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#1f2328;background:#f6f8fa}
body{margin:0;padding:32px;max-width:1280px;margin-inline:auto}
h1{margin:0 0 4px;font-size:24px}h2{font-size:17px;margin:32px 0 12px}.sub{color:#57606a;margin:0 0 24px}
.tiles{display:flex;gap:12px;flex-wrap:wrap}.tile{border:1px solid #d0d7de;border-left:5px solid var(--c);background:#fff;border-radius:8px;padding:12px 16px;min-width:130px;text-align:left;cursor:pointer;font:inherit;color:#57606a}
.tile span{display:block;font-size:26px;font-weight:700;color:var(--c)}.tile.on{outline:2px solid var(--c)}
.kpi{display:flex;gap:24px;margin:16px 0 0;color:#57606a}.kpi b{color:#1f2328;font-size:18px}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #d0d7de;border-radius:8px;overflow:hidden;font-size:14px}
th,td{padding:8px 10px;border-bottom:1px solid #eaeef2;text-align:left;vertical-align:top}th{background:#f6f8fa;font-weight:600;position:sticky;top:0}
td.n{text-align:center}.id{font-family:ui-monospace,monospace;white-space:nowrap}.exp{color:#57606a;font-size:12px;margin-top:4px}
.note{color:#57606a;font-size:13px;max-width:360px}.pill{display:inline-block;padding:2px 8px;border-radius:12px;color:#fff;background:var(--c);font-size:12px;white-space:nowrap}
.legend{color:#57606a;font-size:13px;line-height:1.7}
@media print{body{padding:0;max-width:none}input{display:none}th{position:static}tr{break-inside:avoid}.tile{cursor:default}h2{break-after:avoid}}input{padding:8px 10px;border:1px solid #d0d7de;border-radius:6px;width:280px;font:inherit;margin-bottom:12px}
</style></head><body>
<h1>MacQueen Website — Regression Report</h1>
<p class="sub">v5.macqueen.co · ${this.started.toLocaleString('en-GB')} · ${total} test cases · run status: ${result.status}</p>
<div class="tiles">${tiles}</div>
<div class="kpi"><div>Executed <b>${executed}</b> / ${total}</div><div>Pass rate (of executed) <b>${passRate}%</b></div></div>
<h2>By area</h2>
<table><tr><th>Area</th>${ORDER.map(s => `<th class="n">${s}</th>`).join('')}<th class="n">Total</th></tr>${areaRows}</table>
<h2>Test cases</h2>
<input id="q" placeholder="Filter by ID, area or text…">
<table id="t"><thead><tr><th>ID</th><th>Area</th><th>Test case</th><th>Priority</th><th>Status</th><th>Notes</th></tr></thead><tbody>${body}</tbody></table>
<h2>Status legend</h2><div class="legend">
<b>Passed</b> — automated check passed. <b>Failed</b> — automated check failed (see notes). <b>Known bug</b> — fails because of a site bug already found; turns Failed when the bug is fixed.<br>
<b>Blocked</b> — could not run because a precondition on the site is broken (e.g. results never load, no rooms available). <b>Needs test data</b> — needs login/card values in .env; run locally.<br>
<b>Manual</b> — not automatable safely (real emails/OTP, 3-D Secure, submissions that reach real teams). <b>Not run</b> — no result.</div>
<script>
const rows=[...document.querySelectorAll('#t tbody tr')];let on=null;
document.querySelectorAll('.tile').forEach(b=>b.onclick=()=>{on=on===b.dataset.s?null:b.dataset.s;document.querySelectorAll('.tile').forEach(x=>x.classList.toggle('on',x.dataset.s===on));f()});
document.getElementById('q').oninput=f;function f(){const q=document.getElementById('q').value.toLowerCase();rows.forEach(r=>r.hidden=(on&&r.dataset.s!==on)||(q&&!r.innerText.toLowerCase().includes(q)))}
</script></body></html>`;
    fs.writeFileSync(path.join(outDir, 'regression-report.html'), html);
    try { await writeReportPdf(ROOT); } catch (e) { console.warn('PDF export failed:', (e as Error).message); }
    console.log(`\nTest-case report: reports/regression-report.html + .pdf  (${ORDER.map(s => `${s}: ${count(s)}`).join(', ')})`);
  }
}
