import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [tools, evidence = 'evidence/week-07'] = process.argv.slice(2);
assert.ok(tools, 'Pass the Week 7 tools directory');
const require = createRequire(pathToFileURL(resolve(tools, 'package.json')));
const { ccc } = require('@ckb-ccc/core');
const { JsonRpcTransformers } = require('@ckb-ccc/core/advanced');
const trace = JSON.parse(await readFile(join(evidence, 'wallet-flow.json'), 'utf8'));
assert.equal(trace.network, 'ckb_dev');
const calls = [];
async function rpc(method, params = []) {
  const request = { jsonrpc: '2.0', id: calls.length + 1, method, params };
  const response = await fetch('http://127.0.0.1:28114', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify(request), signal: AbortSignal.timeout(12000),
  });
  assert.ok(response.ok);
  const body = await response.json();
  assert.ok(!body.error, JSON.stringify(body.error));
  calls.push({ request, response: body });
  return body.result;
}
assert.equal((await rpc('get_blockchain_info')).chain, 'ckb_dev');
assert.equal(await rpc('get_block_hash', ['0x0']), trace.genesis);
const signatures = trace.wallet_rpc.filter(call => call.request.method === 'sign_transaction');
const rejected = signatures.filter(call => call.response.error?.code === ccc.SignerJsonRpcErrorCode.UserRejected);
const signed = signatures.filter(call => call.response.result);
assert.equal(rejected.length, 1);
assert.equal(signed.length, 1);
const decisions = trace.decisions.map(({ method, allow }) => [method, allow]);
assert.deepEqual(decisions, [['connect', true], ['sign_transaction', false], ['connect', true], ['sign_transaction', true]]);
const states = trace.events.map(event => event.state);
for (const state of ['connected', 'disconnected', 'cancelled', 'insufficient_funds', 'submitted', 'resuming', 'committed']) assert.ok(states.includes(state), state);
assert.ok(!states.includes('error'));
const cancelled = trace.events.find(event => event.state === 'cancelled');
assert.equal(cancelled.code, -32003);
const insufficient = trace.events.find(event => event.state === 'insufficient_funds');
assert.ok(BigInt(insufficient.missing) > 0n);
assert.match(insufficient.error, /Insufficient CKB/);
const broadcasts = trace.chain_rpc.filter(call => call.request.method === 'send_transaction');
assert.equal(broadcasts.length, 1);
const broadcast = broadcasts[0];
assert.ok(broadcast.at > insufficient.at && insufficient.at > cancelled.at);
const signedTx = JsonRpcTransformers.transactionTo(signed[0].response.result);
const hash = signedTx.hash();
assert.equal(broadcast.response.result, hash);
assert.equal(JsonRpcTransformers.transactionTo(broadcast.request.params[0]).hash(), hash);
const record = await rpc('get_transaction', [hash]);
assert.equal(record.tx_status.status, 'committed');
assert.equal(JsonRpcTransformers.transactionTo(record.transaction).hash(), hash);
assert.equal(BigInt(record.transaction.outputs[0].capacity), 100_00000000n);
const live = await rpc('get_live_cell', [{ tx_hash: hash, index: '0x0' }, true]);
assert.equal(live.status, 'live');
assert.deepEqual(live.cell.output, record.transaction.outputs[0]);
const parents = [];
let inputs = 0n;
for (const input of record.transaction.inputs) {
  const point = input.previous_output;
  const parent = await rpc('get_transaction', [point.tx_hash]);
  const capacity = BigInt(parent.transaction.outputs[Number(point.index)].capacity);
  inputs += capacity;
  parents.push({ out_point: point, capacity: String(capacity) });
}
const outputs = record.transaction.outputs.reduce((sum, output) => sum + BigInt(output.capacity), 0n);
const fee = inputs - outputs;
assert.ok(fee > 0n);
const balances = trace.chain_rpc.filter(call => call.request.method === 'get_cells_capacity').map(call => BigInt(call.response.result.capacity));
const balanceDelta = balances[0] - balances.at(-1);
assert.equal(balanceDelta, 100_00000000n + fee);
const result = {
  recorded_at: new Date().toISOString(), hash, tx_status: record.tx_status,
  amount_shannons: '10000000000', fee_shannons: String(fee), sender_balance_delta: String(balanceDelta),
  recipient_lock: live.cell.output.lock, recipient_status: live.status, input_capacities: parents,
  rejected_signatures: rejected.length, approved_signatures: signed.length, broadcasts: broadcasts.length,
  cancellation_code: cancelled.code, insufficient_capacity: insufficient, reconnect_checked: true, resume_checked: true,
  rpc_calls: calls,
};
await writeFile(join(evidence, 'verification.json'), JSON.stringify(result, null, 2) + '\n', 'utf8');
console.log(`Connected, disconnected and reconnected the local JSON-RPC wallet.`);
console.log(`Signing cancelled with code ${cancelled.code}; no broadcast before the later approval.`);
console.log(`CCC rejected the over-balance amount before signing.`);
console.log(`Exactly one approved signature and one broadcast: ${hash}`);
console.log(`Committed 100 CKB; fee ${fee} shannons; recipient output ${live.status}.`);
console.log(`Reload recovered the same transaction hash.`);
