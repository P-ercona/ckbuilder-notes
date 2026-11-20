import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [cli, tools, output = '.local/week-05-evidence', work = '.local/week-05-run'] = process.argv.slice(2);
assert.ok(cli && tools, 'Pass the OffCKB CLI path and Spore tools directory');
const require = createRequire(pathToFileURL(resolve(tools, 'package.json')));
const { ccc } = require('@ckb-ccc/core');
const { JsonRpcTransformers } = require('@ckb-ccc/core/advanced');
const { createSpore, transferSpore, findSpore } = require('@ckb-ccc/spore');
const { unpackToRawSporeData, SCRIPTS_SPORE_TESTNET } = require('@ckb-ccc/spore/advanced');
const root = fileURLToPath(new URL('../../', import.meta.url));
const endpoint = 'http://127.0.0.1:28114';
const json = value => JSON.stringify(value, null, 2) + '\n';
const calls = [];

async function rpc(method, params = []) {
  const request = { jsonrpc: '2.0', id: calls.length + 1, method, params };
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(request), signal: AbortSignal.timeout(8000),
  });
  assert.ok(response.ok, `RPC HTTP ${response.status}`);
  const body = await response.json();
  calls.push({ at: new Date().toISOString(), request, response: body });
  assert.equal(body.id, request.id);
  assert.ok(!body.error, JSON.stringify(body.error));
  return body.result;
}

function offckb(args) {
  try {
    return execFileSync(process.execPath, [join(root, 'exercises/week-01/offckb.mjs'), cli, ...args], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, timeout: 20000,
    });
  } catch {
    throw new Error(`OffCKB ${args.includes('accounts') ? 'accounts' : 'system-scripts'} failed`);
  }
}

function exportedScripts(style) {
  const text = offckb(['system-scripts', '--export-style', style]);
  return JSON.parse(text.slice(text.indexOf('{')));
}

const chain = await rpc('get_blockchain_info');
assert.equal(chain.chain, 'ckb_dev');
const genesis = await rpc('get_block_hash', ['0x0']);
const week1 = JSON.parse(await readFile(join(root, 'evidence/week-01/devnet-rpc.json'), 'utf8'));
assert.equal(genesis, week1.summary.genesis_hash, 'Expected the Week 1 Devnet genesis');
const client = new ccc.ClientPublicTestnet({ url: endpoint, scripts: exportedScripts('ccc'), fallbacks: [] });
const deployed = exportedScripts('lumos').SCRIPTS.SPORE;
assert.ok(deployed, 'Expected a deployed Spore script');
const dep = { outPoint: { txHash: deployed.TX_HASH, index: deployed.INDEX }, depType: deployed.DEP_TYPE };
const codeCell = await client.getCell(dep.outPoint);
assert.ok(codeCell);
const binaryHash = ccc.hashCkb(codeCell.outputData);
const cliRoot = resolve(cli, '../..');
const bundledBinary = await readFile(join(cliRoot, 'ckb/devnet/specs/spore/spore'));
assert.equal(binaryHash, ccc.hashCkb(bundledBinary), 'Expected the bundled OffCKB Spore binary');
const scriptInfo = {
  codeHash: deployed.CODE_HASH, hashType: deployed.HASH_TYPE,
  cellDeps: [{ cellDep: dep }], cobuild: true,
};

const accounts = offckb(['--json', 'accounts', '--show-private-keys']).trim().split(/\r?\n/)
  .map(line => JSON.parse(line)).find(line => line.command === 'accounts' && line.forked === false)?.accounts;
assert.ok(accounts?.[0]?.privkey && accounts?.[2]?.privkey);
const creator = new ccc.SignerCkbPrivateKey(client, accounts[0].privkey);
const recipient = new ccc.SignerCkbPrivateKey(client, accounts[2].privkey);
const creatorLock = (await creator.getAddressObjSecp256k1()).script;
const recipientLock = (await recipient.getAddressObjSecp256k1()).script;
assert.notEqual(creatorLock.hash(), recipientLock.hash());
const contentType = 'text/plain;charset=utf-8';
const content = 'CKBuilder week 5: café on-chain.\n';
const contentBytes = Buffer.from(content, 'utf8');
const contentSha256 = createHash('sha256').update(contentBytes).digest('hex');
await mkdir(work, { recursive: true });
await mkdir(output, { recursive: true });
const checkpointFile = join(work, 'checkpoint.json');
let checkpoint = { genesis, scriptInfo, contentType, contentSha256 };
try { checkpoint = JSON.parse(await readFile(checkpointFile, 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
assert.equal(checkpoint.genesis, genesis);
assert.deepEqual(checkpoint.scriptInfo, scriptInfo);
assert.equal(checkpoint.contentSha256, contentSha256);
assert.equal(checkpoint.contentType, contentType);

async function save() {
  await writeFile(checkpointFile + '.tmp', json(checkpoint), 'utf8');
  await rename(checkpointFile + '.tmp', checkpointFile);
}

async function sign(tx) {
  await tx.completeInputsByCapacity(creator);
  await tx.completeFeeBy(creator, 1000);
  const signed = await creator.signTransaction(tx);
  return { hash: signed.hash(), tx: JsonRpcTransformers.transactionFrom(signed) };
}

async function commit(name) {
  const { hash, tx } = checkpoint[name];
  let record = await rpc('get_transaction', [hash]);
  if (!record || record.tx_status.status === 'unknown') {
    // Save the signed transaction before broadcasting so a retry reuses its hash.
    await rpc('test_tx_pool_accept', [tx, 'passthrough']);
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

if (!checkpoint.create) {
  const { tx, id } = await createSpore({ signer: creator, to: creatorLock, data: { contentType, content: contentBytes }, scriptInfo });
  checkpoint.create = { ...await sign(tx), id };
  await save();
}
const created = await commit('create');
const id = checkpoint.create.id;
const firstPoint = { tx_hash: checkpoint.create.hash, index: '0x0' };
const type = created.transaction.outputs[0].type;
assert.equal(type.args, id);
assert.equal(type.code_hash, scriptInfo.codeHash);
assert.equal(type.hash_type, scriptInfo.hashType);
const firstInput = created.transaction.inputs[0];
assert.equal(ccc.hashTypeId({ since: firstInput.since, previousOutput: { txHash: firstInput.previous_output.tx_hash, index: firstInput.previous_output.index } }, 0), id);
assert.deepEqual(created.transaction.outputs[0].lock, JsonRpcTransformers.scriptFrom(creatorLock));

async function lookup(expectedPoint, expectedLock) {
  const indexed = await rpc('get_cells', [{ script: type, script_type: 'type', script_search_mode: 'exact', with_data: true }, 'asc', '0x2']);
  assert.equal(indexed.objects.length, 1, 'Expected exactly one live Cell for this Spore ID');
  assert.deepEqual(indexed.objects[0].out_point, expectedPoint);
  const live = await rpc('get_live_cell', [expectedPoint, true]);
  assert.equal(live.status, 'live');
  assert.deepEqual(live.cell.output.type, type);
  assert.deepEqual(live.cell.output.lock, JsonRpcTransformers.scriptFrom(expectedLock));
  const packed = live.cell.data.content;
  assert.equal(indexed.objects[0].output_data, packed);
  const decoded = unpackToRawSporeData(packed);
  assert.equal(decoded.contentType, contentType);
  assert.ok(!decoded.clusterId);
  const bytes = Buffer.from(ccc.bytesFrom(decoded.content));
  assert.equal(bytes.toString('utf8'), content);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), contentSha256);
  const found = await findSpore(client, id, [scriptInfo]);
  assert.ok(found?.spore.outPoint.eq(ccc.OutPoint.from({ txHash: expectedPoint.tx_hash, index: expectedPoint.index })));
  return { out_point: expectedPoint, owner_lock: live.cell.output.lock, owner_lock_hash: expectedLock.hash(), status: live.status, packed_data: packed, content_type: decoded.contentType, content, content_bytes: bytes.length, content_sha256: contentSha256, capacity_shannons: String(BigInt(live.cell.output.capacity)), indexed_matches: indexed.objects.length };
}

if (!checkpoint.createdLookup) {
  checkpoint.createdLookup = await lookup(firstPoint, creatorLock);
  await save();
}
if (!checkpoint.transfer) {
  const { tx } = await transferSpore({ signer: creator, id, to: recipientLock, scripts: [scriptInfo] });
  checkpoint.transfer = await sign(tx);
  await save();
}
const transferred = await commit('transfer');
assert.ok(transferred.transaction.inputs.some(input => input.previous_output.tx_hash === firstPoint.tx_hash && input.previous_output.index === firstPoint.index));
assert.deepEqual(transferred.transaction.outputs[0].type, type);
assert.equal(transferred.transaction.outputs_data[0], created.transaction.outputs_data[0]);
const current = await lookup({ tx_hash: checkpoint.transfer.hash, index: '0x0' }, recipientLock);
const spent = await rpc('get_live_cell', [firstPoint, false]);
assert.ok(['unknown', 'dead'].includes(spent.status));
assert.equal(current.packed_data, checkpoint.createdLookup.packed_data);
const result = {
  recorded_at: new Date().toISOString(), network: chain.chain, genesis,
  node: process.version, ccc: require('@ckb-ccc/core/package.json').version, spore_sdk: require('@ckb-ccc/spore/package.json').version,
  deployment: { script_info: scriptInfo, binary_hash: binaryHash, bundled_binary_matches: true, ccc_testnet_v2_binary_hash: SCRIPTS_SPORE_TESTNET.V2.codeHash }, spore_id: id, type,
  creation: { hash: checkpoint.create.hash, tx_status: created.tx_status, lookup: checkpoint.createdLookup },
  transfer: { hash: checkpoint.transfer.hash, tx_status: transferred.tx_status, lookup: current, original_cell_status: spent.status },
  content_unchanged: true, rpc_calls: calls,
};
await writeFile(join(output, 'spore-rpc.json'), json(result), 'utf8');
console.log(`Spore ID ${id}`);
console.log(`Creation ${created.tx_status.status}: ${checkpoint.create.hash}`);
console.log(`Transfer ${transferred.tx_status.status}: ${checkpoint.transfer.hash}`);
console.log(`Content readback: ${JSON.stringify(content)} (${contentBytes.length} bytes)`);
console.log(`Content SHA-256 ${contentSha256}`);
console.log(`Current owner lock hash ${current.owner_lock_hash}`);
console.log(`Unchanged packed data; exactly ${current.indexed_matches} live Cell; original Cell ${spent.status}`);
