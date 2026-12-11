import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [tools, output = '.local/week-08-evidence'] = process.argv.slice(2);
assert.ok(tools, 'Pass the CCC tools directory');
const require = createRequire(pathToFileURL(resolve(tools, 'package.json')));
const { ccc } = require('@ckb-ccc/core');
const roundTrips = [];
for (const args of ['0x', '0x00', ccc.hexFrom(Buffer.from('café', 'utf8')), '0x' + 'ab'.repeat(32)]) {
  const script = ccc.Script.from({ codeHash: '0x' + '11'.repeat(32), hashType: 'type', args });
  const bytes = Buffer.from(script.toBytes());
  const argsBytes = (args.length - 2) / 2;
  const manual = Buffer.alloc(53 + argsBytes);
  manual.writeUInt32LE(manual.length, 0);
  manual.writeUInt32LE(16, 4);
  manual.writeUInt32LE(48, 8);
  manual.writeUInt32LE(49, 12);
  Buffer.from(script.codeHash.slice(2), 'hex').copy(manual, 16);
  manual[48] = 1;
  manual.writeUInt32LE(argsBytes, 49);
  Buffer.from(args.slice(2), 'hex').copy(manual, 53);
  assert.deepEqual(bytes, manual);
  assert.ok(ccc.Script.fromBytes(bytes).eq(script));
  roundTrips.push({ args, args_bytes: argsBytes, total_bytes: bytes.length, offsets: [16, 48, 49], encoded: ccc.hexFrom(bytes) });
}

const valid = Buffer.from(ccc.bytesFrom(roundTrips.at(-1).encoded));
const mutations = [
  ['truncated payload', bytes => bytes.subarray(0, bytes.length - 1)],
  ['wrong total size', bytes => { bytes.writeUInt32LE(bytes.length + 1, 0); return bytes; }],
  ['descending field offsets', bytes => { bytes.writeUInt32LE(15, 8); return bytes; }],
  ['incorrect args length', bytes => { bytes.writeUInt32LE(33, 49); return bytes; }],
  ['unknown hash type', bytes => { bytes[48] = 255; return bytes; }],
];
const rejected = [];
for (const [name, mutate] of mutations) {
  const bytes = mutate(Buffer.from(valid));
  let message;
  try { ccc.Script.fromBytes(bytes); } catch (error) { message = error.message; }
  assert.ok(message, `Expected rejection for ${name}`);
  rejected.push({ name, encoded: ccc.hexFrom(bytes), error: message });
}

const absent = ccc.WitnessArgs.from({});
const empty = ccc.WitnessArgs.from({ lock: '0x' });
assert.notEqual(ccc.hexFrom(absent.toBytes()), ccc.hexFrom(empty.toBytes()));
assert.equal(ccc.WitnessArgs.fromBytes(absent.toBytes()).lock, undefined);
assert.equal(ccc.WitnessArgs.fromBytes(empty.toBytes()).lock, '0x');
const input = ccc.CellInput.from({ since: 0n, previousOutput: { txHash: '0x' + '22'.repeat(32), index: 3 } });
const manualInput = Buffer.alloc(44);
manualInput.writeBigUInt64LE(0n, 0);
Buffer.from('22'.repeat(32), 'hex').copy(manualInput, 8);
manualInput.writeUInt32LE(3, 40);
assert.deepEqual(Buffer.from(input.toBytes()), manualInput);
const typeIds = [0, 7].map(index => {
  const outputIndex = Buffer.alloc(8);
  outputIndex.writeBigUInt64LE(BigInt(index));
  const preimage = Buffer.concat([manualInput, outputIndex]);
  const id = ccc.hashTypeId(input, index);
  assert.equal(ccc.hashCkb(preimage), id);
  return { input: ccc.hexFrom(manualInput), output_index: index, preimage: ccc.hexFrom(preimage), id };
});
assert.notEqual(typeIds[0].id, typeIds[1].id);
const result = {
  recorded_at: new Date().toISOString(), node: process.version, ccc: require('@ckb-ccc/core/package.json').version,
  round_trips: roundTrips, rejected, witness_options: { absent: ccc.hexFrom(absent.toBytes()), empty: ccc.hexFrom(empty.toBytes()) },
  cell_input_bytes: manualInput.length, type_id_vectors: typeIds,
};
await mkdir(output, { recursive: true });
await writeFile(join(output, 'serialization.json'), JSON.stringify(result, null, 2) + '\n', 'utf8');
console.log(`Script encoding matches a manual Molecule layout in ${roundTrips.length} cases.`);
console.log(`Rejected ${rejected.length} malformed Script encodings.`);
console.log('WitnessArgs preserves absent and empty lock fields as different values.');
console.log(`CellInput is ${manualInput.length} bytes; Type ID preimages are 52 bytes.`);
console.log('Changing the output index changes the Type ID.');
