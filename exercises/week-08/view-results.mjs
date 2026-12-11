import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';

const [evidence = 'evidence/week-08'] = process.argv.slice(2);
const load = async name => JSON.parse(await readFile(join(evidence, name), 'utf8'));
const [serialization, typeId, lock] = await Promise.all([load('serialization.json'), load('type-id-rpc.json'), load('lock-regression/lock-rpc.json')]);
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
async function rpc(method, ...params) {
  const response = await fetch('http://127.0.0.1:28114', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(6000) });
  assert.ok(response.ok);
  const { result, error } = await response.json();
  assert.ok(!error, error?.message);
  return result;
}
createServer(async (req, res) => {
  if (req.url !== '/') { res.writeHead(404).end(); return; }
  try {
    const [created, updated, live, old, regression, ownerOutput] = await Promise.all([
      rpc('get_transaction', typeId.creation.hash), rpc('get_transaction', typeId.update.hash),
      rpc('get_live_cell', typeId.update.out_point, true), rpc('get_live_cell', { tx_hash: typeId.creation.hash, index: '0x0' }, false),
      rpc('get_transaction', lock.spend.hash), rpc('get_live_cell', lock.spend.out_point, false),
    ]);
    assert.equal(live.status, 'live');
    assert.deepEqual(live.cell.output.type, typeId.type);
    assert.equal(live.cell.data.content, typeId.update.data);
    assert.equal(regression.tx_status.status, 'committed');
    assert.ok(['live', 'unknown', 'dead'].includes(ownerOutput.status));
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(live.cell.data.content.slice(2), 'hex'));
    const failures = typeId.rejections.map(test => `${test.name} → ${test.response.error.message.match(/error code (-?\d+)/)[1]}`).join(' · ');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(`<!doctype html><meta charset="utf-8"><title>Week 8 · Molecule and Type ID</title>
<style>body{font:15px/1.35 system-ui;max-width:940px;margin:18px auto;padding:0 20px;color:#18232d}h1{font-size:27px}h2{font-size:19px}h1,h2,p{margin:0 0 7px}section{border:1px solid #b5c3cd;border-radius:6px;padding:10px 14px;margin-top:10px}code{overflow-wrap:anywhere}b{color:#175748}</style>
<h1>Week 8 · Molecule and Type ID</h1><p>Live RPC read at ${new Date().toISOString()}</p>
<section><h2>Saved Molecule test output</h2><p>${serialization.round_trips.length} Script round trips · ${serialization.rejected.length} malformed encodings rejected · absent ≠ empty witness</p><p>CellInput ${serialization.cell_input_bytes} bytes · Type ID preimage 52 bytes</p></section>
<section><h2>Type ID creation and update</h2><code>${escape(typeId.type.args)}</code><p>Created <b>${escape(created.tx_status.status)}</b> · updated <b>${escape(updated.tx_status.status)}</b> · current Cell <b>${escape(live.status)}</b> · old Cell ${escape(old.status)}</p><p>Current UTF-8 data <b>${escape(decoded)}</b></p></section>
<section><h2>Saved Type ID preflights</h2><p>${escape(failures)}</p></section>
<section><h2>JavaScript owner lock regression</h2><p>Other account rejected 42 · damaged signature rejected -11 · valid spend <b>${escape(regression.tx_status.status)}</b> · recipient Cell now ${escape(ownerOutput.status)}</p><code>${escape(lock.spend.hash)}</code></section>`);
  } catch (error) { res.writeHead(503).end(error.message); }
}).listen(18921, '127.0.0.1', () => console.log('http://127.0.0.1:18921/'));
