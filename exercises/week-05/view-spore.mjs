import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [tools, artifact = 'evidence/week-05/spore-rpc.json'] = process.argv.slice(2);
assert.ok(tools, 'Pass the Spore tools directory');
const require = createRequire(pathToFileURL(resolve(tools, 'package.json')));
const { ccc } = require('@ckb-ccc/core');
const { unpackToRawSporeData } = require('@ckb-ccc/spore/advanced');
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
    const [created, transferred, live, spent] = await Promise.all([
      rpc('get_transaction', saved.creation.hash), rpc('get_transaction', saved.transfer.hash),
      rpc('get_live_cell', saved.transfer.lookup.out_point, true),
      rpc('get_live_cell', saved.creation.lookup.out_point, false),
    ]);
    assert.equal(live.status, 'live');
    assert.equal(live.cell.data.content, saved.creation.lookup.packed_data);
    assert.equal(live.cell.output.type.args, saved.spore_id);
    assert.deepEqual(live.cell.output.lock, saved.transfer.lookup.owner_lock);
    const decoded = unpackToRawSporeData(live.cell.data.content);
    const bytes = Buffer.from(ccc.bytesFrom(decoded.content));
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    assert.equal(sha256, saved.transfer.lookup.content_sha256);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Week 5 · Spore on Devnet</title>
<style>body{font:16px/1.4 system-ui;max-width:900px;margin:24px auto;padding:0 20px;color:#18232d}h1,h2,p{margin:0 0 8px}section{border:1px solid #b5c3cd;padding:12px 15px;margin-top:12px;border-radius:6px}code{overflow-wrap:anywhere}b{color:#175748}pre{white-space:pre-wrap;margin:6px 0}</style>
<h1>Week 5 · Spore on Devnet</h1><p>Live RPC read at ${new Date().toISOString()}</p>
<section><h2>Object ID</h2><code>${escape(saved.spore_id)}</code><p>Created <b>${escape(created.tx_status.status)}</b> · transfer <b>${escape(transferred.tx_status.status)}</b> · current Cell <b>${escape(live.status)}</b></p></section>
<section><h2>Content read from the live Cell</h2><p>${escape(decoded.contentType)} · ${bytes.length} UTF-8 bytes</p><pre>${escape(bytes.toString('utf8'))}</pre><p>SHA-256 <code>${sha256}</code></p><b>Packed data matches the creation transaction</b></section>
<section><h2>Ownership after transfer</h2><p>Current owner lock args <code>${escape(live.cell.output.lock.args)}</code></p><p>Previous owner lock args <code>${escape(saved.creation.lookup.owner_lock.args)}</code></p><p>Original Cell <b>${escape(spent.status)}</b> · capacity ${BigInt(live.cell.output.capacity) / 100_000_000n} CKB</p></section>`);
  } catch (error) { res.writeHead(503).end(error.message); }
}).listen(18918, '127.0.0.1', () => console.log('http://127.0.0.1:18918/'));
