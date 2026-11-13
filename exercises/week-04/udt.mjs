import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [cli, output = 'evidence/week-04', work = '.local/week-04-run'] = process.argv.slice(2);
assert.ok(cli, 'Pass the OffCKB CLI path');
const require = createRequire(pathToFileURL(resolve(cli)));
const { ccc } = require('@ckb-ccc/core');
const { JsonRpcTransformers } = require('@ckb-ccc/core/advanced');
const root = fileURLToPath(new URL('../../', import.meta.url));
const endpoint = 'http://127.0.0.1:28114';
const calls = [];
const json = value => JSON.stringify(value, null, 2) + '\n';
const outPoint = (tx_hash, index = '0x0') => ({ tx_hash, index });
const sameScript = (a, b) => a?.code_hash === b.code_hash && a.hash_type === b.hash_type && a.args === b.args;

async function rpcResponse(method, params = []) {
  const request = { jsonrpc: '2.0', id: calls.length + 1, method, params };
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(request), signal: AbortSignal.timeout(8000),
  });
  assert.ok(response.ok, `RPC HTTP ${response.status}`);
  const body = await response.json();
  assert.equal(body.id, request.id);
  calls.push({ at: new Date().toISOString(), request, response: body });
  return body;
}

async function rpc(method, params) {
  const body = await rpcResponse(method, params);
  assert.ok(!body.error, JSON.stringify(body.error));
  return body.result;
}

function offckb(args) {
  try {
    return execFileSync(process.execPath, [join(root, 'exercises/week-01/offckb.mjs'), cli, ...args], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, timeout: 15000,
    });
  } catch {
    throw new Error(`OffCKB ${args.includes('accounts') ? 'accounts' : 'system-scripts'} failed`);
  }
}

const chain = await rpc('get_blockchain_info');
assert.equal(chain.chain, 'ckb_dev');
const genesis = await rpc('get_block_hash', ['0x0']);
const week1 = JSON.parse(await readFile(join(root, 'evidence/week-01/devnet-rpc.json'), 'utf8'));
assert.equal(genesis, week1.summary.genesis_hash, 'Expected the Week 1 Devnet genesis');
const exported = offckb(['system-scripts', '--export-style', 'ccc']);
const scripts = JSON.parse(exported.slice(exported.indexOf('{')));
const accounts = offckb(['--json', 'accounts', '--show-private-keys']).trim().split(/\r?\n/)
  .map(line => JSON.parse(line)).find(line => line.command === 'accounts' && line.forked === false)?.accounts;
assert.ok(accounts?.slice(0, 3).every(account => account.privkey) && accounts.length >= 3);

const client = new ccc.ClientPublicTestnet({ url: endpoint, scripts, fallbacks: [] });
const [issuer, holder, receiver] = accounts.slice(0, 3).map(account => new ccc.SignerCkbPrivateKey(client, account.privkey));
const locks = await Promise.all([issuer, holder, receiver].map(async signer => (await signer.getAddressObjSecp256k1()).script));
const [issuerLock, holderLock, receiverLock] = locks;
const scriptInfo = await client.getKnownScript(ccc.KnownScript.XUdt);
const type = ccc.Script.from({ codeHash: scriptInfo.codeHash, hashType: scriptInfo.hashType, args: issuerLock.hash() });
const typeRpc = JsonRpcTransformers.scriptFrom(type);
const tokenData = amount => ccc.hexFrom(ccc.numToBytes(amount, 16));
const readAmount = data => {
  assert.match(data, /^0x[\da-f]{32}$/);
  return BigInt('0x' + Buffer.from(data.slice(2), 'hex').reverse().toString('hex'));
};

await mkdir(work, { recursive: true });
await mkdir(output, { recursive: true });
const checkpointFile = join(work, 'checkpoint.json');
let checkpoint = { genesis, type: typeRpc };
try { checkpoint = JSON.parse(await readFile(checkpointFile, 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
assert.equal(checkpoint.genesis, genesis);
assert.deepEqual(checkpoint.type, typeRpc);

async function saveCheckpoint() {
  const pending = checkpointFile + '.tmp';
  await writeFile(pending, json(checkpoint), 'utf8');
  await rename(pending, checkpointFile);
}

async function signedTransaction(signer, outputs, input) {
  const tx = ccc.Transaction.from({
    outputs: outputs.map(([lock]) => ({ capacity: 0n, lock, type })),
    outputsData: outputs.map(([, amount]) => tokenData(amount)),
  });
  if (input) tx.addInput({ previousOutput: { txHash: input.tx_hash, index: input.index } });
  tx.addCellDeps(scriptInfo.cellDeps.map(dep => dep.cellDep));
  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer, 1000);
  const signed = await signer.signTransaction(tx);
  return { hash: signed.hash(), tx: JsonRpcTransformers.transactionFrom(signed) };
}

async function commit(name) {
  const { hash, tx } = checkpoint[name];
  let record = await rpc('get_transaction', [hash]);
  if (!record || record.tx_status.status === 'unknown') {
    const body = await rpcResponse('send_transaction', [tx, 'passthrough']);
    if (body.error) {
      record = await rpc('get_transaction', [hash]);
      assert.ok(['pending', 'proposed', 'committed'].includes(record?.tx_status.status), JSON.stringify(body.error));
    } else {
      assert.equal(body.result, hash);
      console.log(`Submitted ${name} ${hash}`);
    }
  }
  for (let i = 0; i < 60; i++) {
    if (record?.tx_status.status === 'committed') return record;
    assert.notEqual(record?.tx_status.status, 'rejected', record?.tx_status.reason);
    await setTimeout(1000);
    record = await rpc('get_transaction', [hash]);
  }
  throw new Error(`Commit not observed for ${hash}; rerun with the same checkpoint.`);
}

async function inputLocks(tx) {
  const parents = new Map();
  for (const { previous_output: point } of tx.inputs) {
    if (!parents.has(point.tx_hash)) parents.set(point.tx_hash, await client.getTransaction(point.tx_hash));
  }
  return tx.inputs.map(({ previous_output: point }) => {
    const lock = parents.get(point.tx_hash)?.transaction.outputs[Number(point.index)]?.lock;
    assert.ok(lock, `Could not resolve input ${point.tx_hash}:${point.index}`);
    return lock.hash();
  });
}

if (!checkpoint.mint) {
  checkpoint.mint = await signedTransaction(issuer, [[holderLock, 1000n]]);
  await saveCheckpoint();
}
const mint = await commit('mint');
const mintedPoint = outPoint(checkpoint.mint.hash);
const minted = readAmount(mint.transaction.outputs_data[0]);
assert.equal(minted, 1000n);
assert.ok(sameScript(mint.transaction.outputs[0].type, typeRpc));
assert.ok(sameScript(mint.transaction.outputs[0].lock, JsonRpcTransformers.scriptFrom(holderLock)));
const mintInputLocks = await inputLocks(mint.transaction);
assert.ok(mintInputLocks.includes(issuerLock.hash()));

if (!checkpoint.rejection) {
  assert.equal((await rpc('get_live_cell', [mintedPoint, true])).status, 'live');
  const { tx } = await signedTransaction(holder, [[receiverLock, 250n], [holderLock, 751n]], mintedPoint);
  const locks = await inputLocks(tx);
  assert.ok(locks.every(hash => hash === holderLock.hash()));
  const rejection = await rpcResponse('test_tx_pool_accept', [tx, 'passthrough']);
  assert.match(rejection.error?.message ?? '', /Inputs\[0\]\.Type.*ValidationFailure.*error code -52\b/s);
  checkpoint.rejection = { request: calls.at(-1).request, response: rejection, input_lock_hashes: locks };
  await saveCheckpoint();
}

if (!checkpoint.transfer) {
  checkpoint.transfer = await signedTransaction(holder, [[receiverLock, 250n], [holderLock, 750n]], mintedPoint);
  await saveCheckpoint();
}
const transfer = await commit('transfer');
const transferInputLocks = await inputLocks(transfer.transaction);
assert.ok(transferInputLocks.every(hash => hash === holderLock.hash()));
assert.ok(transfer.transaction.inputs.some(({ previous_output: point }) => point.tx_hash === mintedPoint.tx_hash && point.index === mintedPoint.index));
const outputs = [];
for (const [index, role, lock, amount] of [[0, 'recipient', receiverLock, 250n], [1, 'holder change', holderLock, 750n]]) {
  const point = outPoint(checkpoint.transfer.hash, `0x${index.toString(16)}`);
  const live = await rpc('get_live_cell', [point, true]);
  assert.equal(live.status, 'live');
  assert.ok(sameScript(live.cell.output.type, typeRpc));
  assert.ok(sameScript(live.cell.output.lock, JsonRpcTransformers.scriptFrom(lock)));
  assert.equal(readAmount(live.cell.data.content), amount);
  outputs.push({ role, out_point: point, amount: String(amount), data: live.cell.data.content, capacity_shannons: String(BigInt(live.cell.output.capacity)) });
}
const total = outputs.reduce((sum, output) => sum + BigInt(output.amount), 0n);
assert.equal(total, minted);
const spent = await rpc('get_live_cell', [mintedPoint, false]);
assert.ok(['unknown', 'dead'].includes(spent.status));

const summary = {
  network: chain.chain, genesis, type: typeRpc, issuer_lock_hash: issuerLock.hash(), holder_lock_hash: holderLock.hash(),
  mint: { out_point: mintedPoint, amount: String(minted), data: mint.transaction.outputs_data[0], tx_status: mint.tx_status, input_lock_hashes: mintInputLocks },
  transfer: { hash: checkpoint.transfer.hash, tx_status: transfer.tx_status, input_lock_hashes: transferInputLocks, outputs, total: String(total), spent_mint_cell_status: spent.status },
  rejected_preflight: { input_amount: '1000', attempted_output_amount: '1001', ...checkpoint.rejection },
};
await writeFile(join(output, 'udt-rpc.json'), json({ recorded_at: new Date().toISOString(), node: process.version, ccc: require('@ckb-ccc/core/package.json').version, ...summary, rpc_calls: calls }), 'utf8');
console.log(`Mint ${summary.mint.tx_status.status}: ${checkpoint.mint.hash} (${minted} units)`);
console.log(`Preflight rejected ${summary.rejected_preflight.attempted_output_amount} output units: ${checkpoint.rejection.response.error.message}`);
console.log(`Transfer ${transfer.tx_status.status}: ${checkpoint.transfer.hash} (250 + 750 = ${total} units)`);
console.log(`Original mint cell: ${spent.status}`);
