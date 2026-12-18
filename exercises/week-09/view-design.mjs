import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';

const [directory = '.local/week-09-evidence'] = process.argv.slice(2);
const result = JSON.parse(await readFile(join(directory, 'design-checks.json'), 'utf8'));
assert.equal(result.counts.total, result.cases.length);
assert.ok(result.cases.every(item => ['passed', 'rejected as expected'].includes(item.result)));
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const server = createServer((request, response) => {
  if (request.url !== '/') { response.writeHead(404).end(); return; }
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  response.end(`<!doctype html><meta charset="utf-8"><title>Week 9 · File record checks</title>
<style>body{font:15px/1.4 system-ui;max-width:1000px;margin:18px auto;padding:0 22px;color:#192d3b}h1{font-size:27px}h2{font-size:18px}h1,h2,p{margin:0 0 7px}section{border:1px solid #bcc9d3;border-radius:6px;padding:12px 16px;margin-top:10px}code{overflow-wrap:anywhere;font-size:13px}b{color:#16604e}.cases{display:grid;grid-template-columns:1fr 1fr;gap:2px 20px;font-size:12px}</style>
<h1>Week 9 · File record checks</h1><p>Saved offline run · ${escape(result.recorded_at)} · ${escape(result.node)} · CCC ${escape(result.ccc)}</p>
<section><h2>${result.counts.total} cases passed</h2><p><b>${result.counts.passed} successful checks · ${result.counts.rejected} expected rejections</b></p><div class="cases">${result.cases.map(item => `<div>✓ ${escape(item.name)}</div>`).join('')}</div></section>
<section><h2>Pinned file fixture</h2><p>${escape(result.fixture.path)} · ${result.fixture.bytes} bytes</p><code>SHA-256 ${escape(result.fixture.sha256)}</code><br><code>Git commit ${escape(result.fixture.commit)}</code></section>
<section><h2>Record size</h2><p>First record: <b>${result.first_record.data_bytes} data bytes · ${result.first_record.minimum_ckb} CKB</b><br>Revision fixture: <b>${result.revision_fixture.data_bytes} data bytes · ${result.revision_fixture.minimum_ckb} CKB</b></p><p>Occupied capacity with a standard 20-byte lock argument; fees are separate.</p></section>
<p style="margin-top:10px">Revision fixtures use synthetic OutPoints. No transaction was built or submitted.</p>`);
});
server.listen(18922, '127.0.0.1', () => console.log('http://127.0.0.1:18922/'));
