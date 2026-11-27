import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const [artifact = 'evidence/week-06/lock-rpc.json'] = process.argv.slice(2);
const saved = JSON.parse(await readFile(artifact, 'utf8'));
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
async function rpc(method, ...params) {
  const response = await fetch('http://127.0.0.1:28114', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(5000),
  });
  assert.ok(response.ok, `RPC HTTP ${response.status}`);
  const body = await response.json();
  assert.ok(!body.error, body.error?.message);
  return body.result;
}

createServer(async (req, res) => {
  if (req.url !== '/') { res.writeHead(404).end(); return; }
  try {
    const [funded, spent, old, live] = await Promise.all([
      rpc('get_transaction', saved.funding.hash), rpc('get_transaction', saved.spend.hash),
      rpc('get_live_cell', saved.funding.protected_out_point, false),
      rpc('get_live_cell', saved.spend.out_point, true),
    ]);
    assert.equal(live.status, 'live');
    assert.deepEqual(live.cell.output.lock, saved.contract.owner_lock);
    const rows = saved.cases.map(entry => {
      const error = entry.response.error?.message;
      const code = error?.match(/error code (-?\d+)/)?.[1];
      const source = error?.match(/source: (Inputs\[\d+\]\.Lock)/)?.[1];
      return `<tr><td>${escape(entry.name)}</td><td>${error ? `rejected · ${escape(source)} · code ${escape(code)}` : 'accepted'}</td></tr>`;
    }).join('');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(`<!doctype html><meta charset="utf-8"><title>Week 6 · Simple owner lock</title>
<style>body{font:16px/1.4 system-ui;max-width:900px;margin:20px auto;padding:0 20px;color:#18232d}h1,h2,p{margin:0 0 8px}section{border:1px solid #b5c3cd;padding:12px 15px;margin-top:12px;border-radius:6px}code{overflow-wrap:anywhere}td{padding:6px 16px 6px 0}b{color:#175748}</style>
<h1>Week 6 · Simple owner lock</h1><p>Live RPC read at ${new Date().toISOString()}</p>
<section><h2>Lock rule</h2><p>Require an input with this owner lock hash</p><code>${escape(saved.contract.owner_lock_hash)}</code></section>
<section><h2>Saved node preflight results</h2><table>${rows}</table></section>
<section><h2>Devnet confirmation</h2><p>Funding <b>${escape(funded.tx_status.status)}</b> · spend <b>${escape(spent.tx_status.status)}</b></p><code>${escape(saved.spend.hash)}</code><p>Original locked Cell <b>${escape(old.status)}</b> · owner output <b>${escape(live.status)}</b> · ${BigInt(live.cell.output.capacity) / 100_000_000n} CKB</p></section>`);
  } catch (error) { res.writeHead(503).end(error.message); }
}).listen(18919, '127.0.0.1', () => console.log('http://127.0.0.1:18919/'));
