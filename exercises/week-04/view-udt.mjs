import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const [artifact = 'evidence/week-04/udt-rpc.json'] = process.argv.slice(2);
const saved = JSON.parse(await readFile(artifact, 'utf8'));
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
async function rpc(method, ...params) {
  const response = await fetch('http://127.0.0.1:28114', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`RPC HTTP ${response.status}`);
  const { result, error } = await response.json();
  if (error) throw new Error(error.message);
  return result;
}

createServer(async (req, res) => {
  if (req.url !== '/') { res.writeHead(404).end(); return; }
  try {
    const [mint, transfer, spent, ...cells] = await Promise.all([
      rpc('get_transaction', saved.mint.out_point.tx_hash),
      rpc('get_transaction', saved.transfer.hash),
      rpc('get_live_cell', saved.mint.out_point, false),
      ...saved.transfer.outputs.map(output => rpc('get_live_cell', output.out_point, true)),
    ]);
    const amounts = cells.map(({ status, cell }) => {
      if (status !== 'live') throw new Error('Expected a live token output');
      return BigInt('0x' + Buffer.from(cell.data.content.slice(2, 34), 'hex').reverse().toString('hex'));
    });
    const [received, change] = amounts;
    const rejection = saved.rejected_preflight.response.error;
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Week 4 · xUDT on Devnet</title>
<style>body{font:16px/1.45 system-ui;max-width:860px;margin:24px auto;padding:0 20px;color:#18232d}h1,h2,p{margin:0 0 8px}section{border:1px solid #b5c3cd;padding:12px 15px;margin-top:12px;border-radius:6px}code{overflow-wrap:anywhere}b{color:#175748}</style>
<h1>Week 4 · xUDT on Devnet</h1><p>Live RPC read at ${new Date().toISOString()}</p>
<section><h2>Issuance</h2><p>${escape(saved.mint.amount)} token units · <b>${escape(mint.tx_status.status)}</b> · original Cell now <b>${escape(spent.status)}</b></p><code>${escape(saved.mint.out_point.tx_hash)}</code></section>
<section><h2>Transfer</h2><p><b>${received}</b> recipient + <b>${change}</b> holder change = ${received + change} units · both output Cells live · <b>${escape(transfer.tx_status.status)}</b></p><code>${escape(saved.transfer.hash)}</code></section>
<section><h2>Rejected preflight</h2><p>Saved node response from before the transfer · 1,000 in, 1,001 out</p><code>${escape(rejection.message)}</code></section>`);
  } catch (error) { res.writeHead(503).end(error.message); }
}).listen(18917, '127.0.0.1', () => console.log('http://127.0.0.1:18917/'));
