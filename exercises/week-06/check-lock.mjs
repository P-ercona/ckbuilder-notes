import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [cli, tools, output = '.local/week-06-evidence', work = '.local/week-06-run'] = process.argv.slice(2);
assert.ok(cli && tools, 'Pass the OffCKB CLI path and Week 6 tools directory');
const require = createRequire(pathToFileURL(resolve(tools, 'package.json')));
const { ccc } = require('@ckb-ccc/core');
const { JsonRpcTransformers } = require('@ckb-ccc/core/advanced');
const root = fileURLToPath(new URL('../../', import.meta.url));
const endpoint = 'http://127.0.0.1:28114';
const json = value => JSON.stringify(value, null, 2) + '\n';
const calls = [];

async function rpcResponse(method, params = []) {
  const request = { jsonrpc: '2.0', id: calls.length + 1, method, params };
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(request), signal: AbortSignal.timeout(12000),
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
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, timeout: 20000,
    });
  } catch { throw new Error(`OffCKB ${args.includes('accounts') ? 'accounts' : 'system-scripts'} failed`); }
}

await mkdir(work, { recursive: true });
await mkdir(output, { recursive: true });
const chain = await rpc('get_blockchain_info');
assert.equal(chain.chain, 'ckb_dev');
const genesis = await rpc('get_block_hash', ['0x0']);
const week1 = JSON.parse(await readFile(join(root, 'evidence/week-01/devnet-rpc.json'), 'utf8'));
assert.equal(genesis, week1.summary.genesis_hash);
const exported = offckb(['system-scripts', '--export-style', 'ccc']);
const scripts = JSON.parse(exported.slice(exported.indexOf('{')));
const systemsFile = resolve(work, 'system-scripts.json');
offckb(['system-scripts', '-o', systemsFile]);
const vm = JSON.parse(await readFile(systemsFile, 'utf8')).devnet.ckb_js_vm.script;
const client = new ccc.ClientPublicTestnet({ url: endpoint, scripts, fallbacks: [] });
const vmCell = await client.getCell(vm.cellDeps[0].cellDep.outPoint);
const vmBinary = await readFile(resolve(cli, '../../ckb/devnet/specs/ckb_js_vm'));
assert.equal(ccc.hashCkb(vmCell.outputData), ccc.hashCkb(vmBinary));
const accounts = offckb(['--json', 'accounts', '--show-private-keys']).trim().split(/\r?\n/)
  .map(line => JSON.parse(line)).find(line => line.command === 'accounts' && line.forked === false)?.accounts;
assert.ok(accounts?.[0]?.privkey && accounts?.[1]?.privkey);
const owner = new ccc.SignerCkbPrivateKey(client, accounts[0].privkey);
const other = new ccc.SignerCkbPrivateKey(client, accounts[1].privkey);
const ownerLock = (await owner.getAddressObjSecp256k1()).script;
const otherLock = (await other.getAddressObjSecp256k1()).script;
const code = await readFile(new URL('owner-lock.js', import.meta.url));
const codeData = ccc.hexFrom(code);
const codeHash = ccc.hashCkb(code);
const lock = ccc.Script.from({ codeHash: vm.codeHash, hashType: vm.hashType, args: `0x0000${codeHash.slice(2)}04${ownerLock.hash().slice(2)}` });
assert.notEqual(lock.hash(), ownerLock.hash());
const checkpointFile = join(work, 'checkpoint.json');
let checkpoint = { genesis, codeHash, lock: JsonRpcTransformers.scriptFrom(lock) };
try { checkpoint = JSON.parse(await readFile(checkpointFile, 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
assert.equal(checkpoint.genesis, genesis);
assert.equal(checkpoint.codeHash, codeHash, 'The saved run uses different contract bytes');
assert.deepEqual(checkpoint.lock, JsonRpcTransformers.scriptFrom(lock));

async function save() {
  await writeFile(checkpointFile + '.tmp', json(checkpoint), 'utf8');
  await rename(checkpointFile + '.tmp', checkpointFile);
}

async function signed(tx, signer) {
  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer, 1000);
  const result = await signer.signTransaction(tx);
  return { hash: result.hash(), tx: JsonRpcTransformers.transactionFrom(result) };
}

async function commit(name) {
  const { hash, tx } = checkpoint[name];
  let record = await rpc('get_transaction', [hash]);
  if (!record || record.tx_status.status === 'unknown') {
    const sent = await rpc('send_transaction', [tx, 'passthrough']);
    assert.equal(sent, hash);
    console.log(`Submitted ${name} ${hash}`);
  }
  for (let i = 0; i < 60; i++) {
    if (record?.tx_status.status === 'committed') return record;
    assert.notEqual(record?.tx_status.status, 'rejected', record?.tx_status.reason);
    await setTimeout(1000);
    record = await rpc('get_transaction', [hash]);
  }
  throw new Error(`Commit not observed for ${hash}; rerun with the same checkpoint.`);
}

if (!checkpoint.funding) {
  const tx = ccc.Transaction.from({ outputs: [{ lock: ownerLock }, { capacity: 200_00000000n, lock }], outputsData: [codeData, '0x'] });
  checkpoint.funding = await signed(tx, owner);
  await save();
}
const funding = await commit('funding');
assert.equal(funding.transaction.outputs_data[0], codeData);
assert.deepEqual(funding.transaction.outputs[1].lock, JsonRpcTransformers.scriptFrom(lock));
const protectedPoint = { tx_hash: checkpoint.funding.hash, index: '0x1' };

async function spend(signer, destination) {
  const tx = ccc.Transaction.from({
    inputs: [{ previousOutput: { txHash: protectedPoint.tx_hash, index: protectedPoint.index } }],
    outputs: [{ capacity: 200_00000000n, lock: destination }], outputsData: ['0x'],
  });
  tx.addCellDeps(vm.cellDeps.map(dep => dep.cellDep));
  tx.addCellDeps({ outPoint: { txHash: checkpoint.funding.hash, index: 0 }, depType: 'code' });
  // Include a separate signed input, even though the protected Cell covers the output.
  await tx.completeInputsAddOne(signer);
  return signed(tx, signer);
}

async function preflight(name, tx, expectedCode) {
  const response = await rpcResponse('test_tx_pool_accept', [tx, 'passthrough']);
  const entry = { name, request: calls.at(-1).request, response };
  if (expectedCode === undefined) {
    assert.ok(!response.error, JSON.stringify(response.error));
  } else {
    assert.match(response.error?.message ?? '', new RegExp(`ValidationFailure.*error code ${expectedCode}\\b`, 's'));
  }
  return entry;
}

if (!checkpoint.cases) {
  assert.equal((await rpc('get_live_cell', [protectedPoint, false])).status, 'live');
  const unauthorized = await spend(other, otherLock);
  const rejectedOther = await preflight('different owner input', unauthorized.tx, 42);
  assert.match(rejectedOther.response.error.message, /Inputs\[0\]\.Lock/);
  const authorized = await spend(owner, ownerLock);
  const damaged = structuredClone(authorized.tx);
  const witness = ccc.WitnessArgs.fromBytes(ccc.bytesFrom(damaged.witnesses[1]));
  assert.equal(ccc.bytesFrom(witness.lock).length, 65);
  witness.lock = '0x' + '00'.repeat(65);
  damaged.witnesses[1] = ccc.hexFrom(witness.toBytes());
  const rejectedSignature = await preflight('damaged owner signature', damaged, -11);
  assert.match(rejectedSignature.response.error.message, /Inputs\[1\]\.Lock/);
  const accepted = await preflight('valid owner signature', authorized.tx);
  checkpoint.cases = [rejectedOther, rejectedSignature, accepted];
  checkpoint.spend = authorized;
  await save();
}
const spent = await commit('spend');
assert.ok(spent.transaction.inputs.some(input => input.previous_output.tx_hash === protectedPoint.tx_hash && input.previous_output.index === protectedPoint.index));
assert.deepEqual(spent.transaction.outputs[0].lock, JsonRpcTransformers.scriptFrom(ownerLock));
assert.equal(BigInt(spent.transaction.outputs[0].capacity), 200_00000000n);
const previous = await rpc('get_live_cell', [protectedPoint, false]);
assert.ok(['unknown', 'dead'].includes(previous.status));
const outputPoint = { tx_hash: checkpoint.spend.hash, index: '0x0' };
const live = await rpc('get_live_cell', [outputPoint, true]);
assert.ok(['live', 'unknown', 'dead'].includes(live.status));
// Later exercises can spend the recipient output. The committed transaction
// still provides its lock and capacity when it is no longer live.
const recipientOutput = live.cell?.output ?? spent.transaction.outputs[0];
assert.deepEqual(recipientOutput.lock, JsonRpcTransformers.scriptFrom(ownerLock));
assert.equal(BigInt(recipientOutput.capacity), 200_00000000n);
const codeCellStatus = await rpc('get_live_cell', [{ tx_hash: checkpoint.funding.hash, index: '0x0' }, false]);
assert.equal(codeCellStatus.status, 'live');
const result = {
  recorded_at: new Date().toISOString(), network: chain.chain, genesis, node: process.version,
  ccc: require('@ckb-ccc/core/package.json').version,
  contract: { data_hash: codeHash, sha256: createHash('sha256').update(code).digest('hex'), bytes: code.length, lock: checkpoint.lock, owner_lock: JsonRpcTransformers.scriptFrom(ownerLock), owner_lock_hash: ownerLock.hash(), other_lock_hash: otherLock.hash(), vm_script: vm, vm_binary_hash: ccc.hashCkb(vmBinary) },
  funding: { hash: checkpoint.funding.hash, tx_status: funding.tx_status, protected_out_point: protectedPoint, code_cell_status: codeCellStatus.status },
  cases: checkpoint.cases,
  spend: { hash: checkpoint.spend.hash, tx_status: spent.tx_status, original_cell_status: previous.status, out_point: outputPoint, live },
  rpc_calls: calls,
};
await writeFile(join(output, 'lock-rpc.json'), json(result), 'utf8');
console.log(`Funded 200 CKB under custom lock: ${checkpoint.funding.hash}`);
for (const entry of checkpoint.cases) console.log(`${entry.name}: ${entry.response.error?.message ?? 'accepted'}`);
console.log(`Authorized spend ${spent.tx_status.status}: ${checkpoint.spend.hash}`);
console.log(`Original Cell ${previous.status}; owner output ${live.status}; contract ${codeHash}`);
