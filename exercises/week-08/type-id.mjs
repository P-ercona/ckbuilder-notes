import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [cli, tools, output = '.local/week-08-evidence', work = '.local/week-08-type-id'] = process.argv.slice(2);
assert.ok(cli && tools, 'Pass the OffCKB CLI path and CCC tools directory');
const require = createRequire(pathToFileURL(resolve(tools, 'package.json')));
const { ccc } = require('@ckb-ccc/core');
const { JsonRpcTransformers } = require('@ckb-ccc/core/advanced');
const root = fileURLToPath(new URL('../../', import.meta.url));
const calls = [];
const json = value => JSON.stringify(value, null, 2) + '\n';
async function rpcResponse(method, params = []) {
  const request = { jsonrpc: '2.0', id: calls.length + 1, method, params };
  const response = await fetch('http://127.0.0.1:28114', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(request), signal: AbortSignal.timeout(12000) });
  assert.ok(response.ok);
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
  try { return execFileSync(process.execPath, [join(root, 'exercises/week-01/offckb.mjs'), cli, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, timeout: 20000 }); }
  catch { throw new Error('OffCKB setup command failed'); }
}
assert.equal((await rpc('get_blockchain_info')).chain, 'ckb_dev');
const genesis = await rpc('get_block_hash', ['0x0']);
assert.equal(genesis, JSON.parse(await readFile(join(root, 'evidence/week-01/devnet-rpc.json'), 'utf8')).summary.genesis_hash);
const exported = offckb(['system-scripts', '--export-style', 'ccc']);
const scripts = JSON.parse(exported.slice(exported.indexOf('{')));
const client = new ccc.ClientPublicTestnet({ url: 'http://127.0.0.1:28114', scripts, fallbacks: [] });
const account = offckb(['--json', 'accounts', '--show-private-keys']).trim().split(/\r?\n/).map(line => JSON.parse(line)).find(line => line.command === 'accounts' && line.forked === false)?.accounts[0];
assert.ok(account?.privkey);
const signer = new ccc.SignerCkbPrivateKey(client, account.privkey);
const lock = (await signer.getAddressObjSecp256k1()).script;
const typeInfo = await client.getKnownScript(ccc.KnownScript.TypeId);
const messages = ['Type ID: café / v1', 'Type ID: café / v2'];
const data = messages.map(message => ccc.hexFrom(Buffer.from(message, 'utf8')));
await mkdir(output, { recursive: true });
await mkdir(work, { recursive: true });
const checkpointFile = join(work, 'checkpoint.json');
let checkpoint = { genesis };
try { checkpoint = JSON.parse(await readFile(checkpointFile, 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
assert.equal(checkpoint.genesis, genesis);
async function save() {
  await writeFile(checkpointFile + '.tmp', json(checkpoint), 'utf8');
  await rename(checkpointFile + '.tmp', checkpointFile);
}
async function signed(tx) {
  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer, 1000);
  const result = await signer.signTransaction(tx);
  return { hash: result.hash(), tx: JsonRpcTransformers.transactionFrom(result) };
}
async function preflight(name, transaction, code) {
  const response = await rpcResponse('test_tx_pool_accept', [transaction, 'passthrough']);
  assert.match(response.error?.message ?? '', new RegExp(`ValidationFailure.*error code ${code}\\b`, 's'));
  assert.ok(response.error.message.includes(typeInfo.codeHash.slice(2)));
  return { name, request: calls.at(-1).request, response };
}
async function commit(name) {
  const { hash, tx } = checkpoint[name];
  let record = await rpc('get_transaction', [hash]);
  if (!record || record.tx_status.status === 'unknown') {
    assert.equal(await rpc('send_transaction', [tx, 'passthrough']), hash);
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
if (!checkpoint.create) {
  const tx = ccc.Transaction.from({});
  await tx.completeInputsAtLeastOne(signer);
  const type = ccc.Script.from({ codeHash: typeInfo.codeHash, hashType: typeInfo.hashType, args: ccc.hashTypeId(tx.inputs[0], 0) });
  tx.addOutput({ capacity: 200_00000000n, lock, type }, data[0]);
  checkpoint.create = await signed(tx);
  checkpoint.type = JsonRpcTransformers.scriptFrom(type);
  await save();
}
if (!checkpoint.rejections) {
  const tooShort = structuredClone(checkpoint.create.tx);
  tooShort.outputs[0].type.args = '0x' + '00'.repeat(31);
  const wrongHash = structuredClone(checkpoint.create.tx);
  wrongHash.outputs[0].type.args = '0x' + '00'.repeat(32);
  // Re-sign each modified transaction so the lock signature does not mask a Type ID failure.
  const badArgs = await signed(JsonRpcTransformers.transactionTo(tooShort));
  const badHash = await signed(JsonRpcTransformers.transactionTo(wrongHash));
  const duplicate = ccc.Transaction.from({ inputs: checkpoint.create.tx.inputs.map(input => ({ previousOutput: { txHash: input.previous_output.tx_hash, index: input.previous_output.index }, since: input.since })) });
  duplicate.addOutput({ capacity: 200_00000000n, lock, type: JsonRpcTransformers.scriptTo(checkpoint.type) }, data[0]);
  duplicate.addOutput({ capacity: 200_00000000n, lock, type: JsonRpcTransformers.scriptTo(checkpoint.type) }, data[0]);
  const badDuplicate = await signed(duplicate);
  checkpoint.rejections = [await preflight('31-byte args', badArgs.tx, -1), await preflight('wrong creation hash', badHash.tx, -3), await preflight('two matching outputs', badDuplicate.tx, -2)];
  await save();
}
const created = await commit('create');
const type = created.transaction.outputs[0].type;
assert.deepEqual(type, checkpoint.type);
const firstInput = JsonRpcTransformers.transactionTo(created.transaction).inputs[0];
const preimage = Buffer.concat([Buffer.from(firstInput.toBytes()), Buffer.alloc(8)]);
assert.equal(ccc.hashCkb(preimage), type.args);
assert.equal(created.transaction.outputs_data[0], data[0]);
const createdPoint = { tx_hash: checkpoint.create.hash, index: '0x0' };
if (!checkpoint.update) {
  const tx = ccc.Transaction.from({ inputs: [{ previousOutput: { txHash: createdPoint.tx_hash, index: createdPoint.index } }] });
  tx.addOutput({ capacity: 200_00000000n, lock, type: JsonRpcTransformers.scriptTo(type) }, data[1]);
  checkpoint.update = await signed(tx);
  await save();
}
const updated = await commit('update');
assert.deepEqual(updated.transaction.outputs[0].type, type);
assert.ok(updated.transaction.inputs.some(input => input.previous_output.tx_hash === createdPoint.tx_hash && input.previous_output.index === '0x0'));
const currentPoint = { tx_hash: checkpoint.update.hash, index: '0x0' };
const live = await rpc('get_live_cell', [currentPoint, true]);
assert.equal(live.status, 'live');
assert.deepEqual(live.cell.output.type, type);
assert.equal(live.cell.data.content, data[1]);
const old = await rpc('get_live_cell', [createdPoint, false]);
assert.ok(['unknown', 'dead'].includes(old.status));
const indexed = await rpc('get_cells', [{ script: type, script_type: 'type', script_search_mode: 'exact', with_data: true }, 'asc', '0x2']);
assert.equal(indexed.objects.length, 1);
assert.deepEqual(indexed.objects[0].out_point, currentPoint);
const result = {
  recorded_at: new Date().toISOString(), network: 'ckb_dev', genesis, node: process.version, ccc: require('@ckb-ccc/core/package.json').version,
  type, type_script_molecule: ccc.hexFrom(JsonRpcTransformers.scriptTo(type).toBytes()), derivation: { first_input: ccc.hexFrom(firstInput.toBytes()), output_index: 0, preimage: ccc.hexFrom(preimage), id: type.args },
  creation: { hash: checkpoint.create.hash, tx_status: created.tx_status, data: data[0], decoded: messages[0] },
  update: { hash: checkpoint.update.hash, tx_status: updated.tx_status, data: data[1], decoded: messages[1], out_point: currentPoint, live, replaced_status: old.status, indexed_matches: indexed.objects.length },
  rejections: checkpoint.rejections, rpc_calls: calls,
};
await writeFile(join(output, 'type-id-rpc.json'), json(result), 'utf8');
console.log(`Type ID ${type.args}`);
for (const entry of checkpoint.rejections) console.log(`${entry.name}: ${entry.response.error.message}`);
console.log(`Creation ${created.tx_status.status}: ${checkpoint.create.hash}`);
console.log(`Update ${updated.tx_status.status}: ${checkpoint.update.hash}`);
console.log(`Same type script, new UTF-8 data; one live Cell; previous Cell ${old.status}.`);
