import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [cli, tools, output = '.local/week-07-evidence', work = '.local/week-07-run'] = process.argv.slice(2);
assert.ok(cli && tools, 'Pass the OffCKB CLI path and Week 7 tools directory');
const require = createRequire(pathToFileURL(resolve(tools, 'package.json')));
const { ccc } = require('@ckb-ccc/core');
const { JsonRpcTransformers } = require('@ckb-ccc/core/advanced');
const { build } = require('esbuild');
const root = fileURLToPath(new URL('../../', import.meta.url));
const endpoint = 'http://127.0.0.1:28114';
const origin = 'http://127.0.0.1:18920';
const json = value => JSON.stringify(value, null, 2) + '\n';
async function nodeRpc(method, params = []) {
  const request = { jsonrpc: '2.0', id: 1, method, params };
  const response = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(request), signal: AbortSignal.timeout(12000) });
  assert.ok(response.ok);
  const body = await response.json();
  assert.ok(!body.error, JSON.stringify(body.error));
  return { request, response: body };
}
const chain = await nodeRpc('get_blockchain_info');
assert.equal(chain.response.result.chain, 'ckb_dev');
const genesis = await nodeRpc('get_block_hash', ['0x0']);
assert.equal(genesis.response.result, JSON.parse(await readFile(join(root, 'evidence/week-01/devnet-rpc.json'), 'utf8')).summary.genesis_hash);
function offckb(args) {
  try {
    return execFileSync(process.execPath, [join(root, 'exercises/week-01/offckb.mjs'), cli, ...args], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, timeout: 20000,
    });
  } catch { throw new Error('OffCKB setup command failed'); }
}
const exported = offckb(['system-scripts', '--export-style', 'ccc']);
const scripts = JSON.parse(exported.slice(exported.indexOf('{')));
const client = new ccc.ClientPublicTestnet({ url: endpoint, scripts, fallbacks: [] });
const accounts = offckb(['--json', 'accounts', '--show-private-keys']).trim().split(/\r?\n/)
  .map(line => JSON.parse(line)).find(line => line.command === 'accounts' && line.forked === false)?.accounts;
assert.ok(accounts?.[0]?.privkey && accounts?.[2]?.privkey);
const localSigner = new ccc.SignerCkbPrivateKey(client, accounts[0].privkey);
const recipientSigner = new ccc.SignerCkbPrivateKey(client, accounts[2].privkey);
const recipient = await recipientSigner.getRecommendedAddress();
const recipientLock = (await recipientSigner.getAddressObjSecp256k1()).script;
const bundle = await build({ entryPoints: [fileURLToPath(new URL('app.mjs', import.meta.url))], bundle: true, write: false, platform: 'browser', format: 'esm', target: 'es2022', nodePaths: [resolve(tools, 'node_modules')] });
const html = await readFile(new URL('index.html', import.meta.url));
await mkdir(output, { recursive: true });
await mkdir(work, { recursive: true });
const checkpointFile = join(work, 'checkpoint.json');
let checkpoint;
try { checkpoint = JSON.parse(await readFile(checkpointFile, 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
if (checkpoint) assert.equal(checkpoint.genesis, genesis.response.result);
const traceFile = join(output, 'wallet-flow.json');
let trace = { started_at: new Date().toISOString(), network: 'ckb_dev', genesis: genesis.response.result, node: process.version, ccc: require('@ckb-ccc/core/package.json').version, chain_rpc: [chain, genesis], wallet_rpc: [], decisions: [], events: [] };
try { trace = JSON.parse(await readFile(traceFile, 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
assert.equal(trace.genesis, genesis.response.result);
let writes = Promise.resolve();
function persist() {
  writes = writes.then(() => writeFile(traceFile, json(trace), 'utf8'));
  return writes;
}
let approval;
let finishApproval;
const sessionConfig = {
  getSigner: () => localSigner,
  getSignerMetadata: () => ({ name: 'Local Devnet wallet' }),
  connect: async networkId => {
    assert.equal(networkId, 'ckb-testnet'); // CCC identifies ckt-prefixed networks by this ID.
    await localSigner.connect();
    return localSigner;
  },
  confirmRequest: request => {
    assert.ok(!approval, 'A wallet request is already waiting for a decision');
    const amount = request.method === 'sign_transaction' ? request.transaction.outputs[0].capacity : undefined;
    approval = { id: randomUUID(), method: request.method, message: amount === undefined ? 'Allow this page to connect to the local Devnet account?' : `Sign a transfer of ${ccc.fixedPointToString(amount)} CKB to the displayed recipient?` };
    return new Promise(resolve => { finishApproval = resolve; });
  },
};
let sessionOwner = ccc.SignerJsonRpcProviderSession.open(sessionConfig);
await persist();
async function bodyOf(req) {
  const parts = [];
  let size = 0;
  for await (const part of req) { size += part.length; assert.ok(size < 2_000_000, 'Request too large'); parts.push(part); }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}
const server = createServer(async (req, res) => {
  function send(value, status = 200) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(json(value));
  }
  try {
    assert.equal(req.headers.host, '127.0.0.1:18920');
    if (req.headers.origin) assert.equal(req.headers.origin, origin);
    if (req.method === 'GET') {
      if (req.url === '/') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(html); return; }
      if (req.url === '/app.js') { res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' }).end(bundle.outputFiles[0].contents); return; }
      if (req.url === '/api/config') { send({ scripts, recipient, recipientLock, checkpoint }); return; }
      if (req.url === '/api/approval') { send({ approval }); return; }
      send({ error: 'Unknown route' }, 404); return;
    }
    assert.equal(req.method, 'POST');
    const body = await bodyOf(req);
    if (req.url === '/rpc') {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) });
      assert.ok(response.ok);
      const value = await response.json();
      trace.chain_rpc.push({ at: new Date().toISOString(), request: body, response: value });
      await persist(); send(value); return;
    }
    if (req.url === '/wallet') {
      let value;
      try { value = { jsonrpc: '2.0', id: body.id, result: await sessionOwner.value.handle(body) }; }
      catch (error) { value = { jsonrpc: '2.0', id: body.id, error: { code: error.code ?? -32000, message: error.message } }; }
      trace.wallet_rpc.push({ at: new Date().toISOString(), request: body, response: value });
      await persist(); send(value); return;
    }
    if (req.url === '/api/decision') {
      assert.ok(approval && body.id === approval.id && typeof body.allow === 'boolean');
      trace.decisions.push({ at: new Date().toISOString(), method: approval.method, allow: body.allow });
      const complete = finishApproval;
      approval = undefined; finishApproval = undefined;
      complete(body.allow);
      await persist(); send({ ok: true }); return;
    }
    if (req.url === '/api/disconnect') {
      assert.ok(!approval);
      await sessionOwner.dispose();
      sessionOwner = ccc.SignerJsonRpcProviderSession.open(sessionConfig);
      send({ ok: true }); return;
    }
    if (req.url === '/api/checkpoint') {
      const tx = JsonRpcTransformers.transactionTo(body.transaction);
      assert.equal(tx.hash(), body.hash);
      assert.equal(String(tx.outputs[0].capacity), body.amount);
      assert.ok(tx.outputs[0].lock.eq(recipientLock));
      assert.ok(!checkpoint || checkpoint.hash === body.hash, 'A transfer is already saved');
      const saved = { genesis: genesis.response.result, ...body };
      await writeFile(checkpointFile + '.tmp', json(saved), 'utf8');
      await rename(checkpointFile + '.tmp', checkpointFile);
      checkpoint = saved;
      send({ ok: true }); return;
    }
    if (req.url === '/api/event') {
      assert.equal(typeof body.state, 'string');
      assert.equal(typeof body.message, 'string');
      trace.events.push({ at: new Date().toISOString(), ...body });
      await persist(); send({ ok: true }); return;
    }
    send({ error: 'Unknown route' }, 404);
  } catch (error) { if (!res.headersSent) send({ error: error.message }, 400); else res.end(); }
});
server.listen(18920, '127.0.0.1', () => console.log(origin));
async function shutdown() {
  if (finishApproval) finishApproval(false);
  await sessionOwner.dispose();
  await persist();
  server.close();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
