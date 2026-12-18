import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRecordCodec } from './record.mjs';

const [tools, output = '.local/week-09-evidence', repository] = process.argv.slice(2);
assert.ok(tools, 'Pass the CCC tools directory');
const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(pathToFileURL(resolve(tools, 'package.json')));
const { ccc } = require('@ckb-ccc/core');
const codec = createRecordCodec(tools);
const commit = 'fa2d38d9c1d60d0d78e8be6e35ce4c845495c3a0';
const source = `https://github.com/P-ercona/ckbuilder-notes/blob/${commit}/weekly-reports/week-08.md`;
const bytes = await readFile(join(root, 'weekly-reports/week-08.md'));
const committed = execFileSync('git', ['show', `${commit}:weekly-reports/week-08.md`], { cwd: repository ? resolve(repository) : root, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
assert.deepEqual(bytes, committed, 'Fixture must match the pinned Git blob');
const first = codec.forFile(bytes, source);
const encoded = codec.encode(first);
const decoded = codec.decode(encoded);
const syntheticPoint = { txHash: '0x' + 'ab'.repeat(32), index: 0 };
const revisedBytes = Buffer.concat([bytes, Buffer.from('\nLocal revision fixture.\n')]);
const second = codec.forFile(revisedBytes, source.replace(commit, 'cd'.repeat(20)), 2, syntheticPoint);
const cases = [];
function pass(name, check) {
  check(); cases.push({ name, result: 'passed' });
}
function reject(name, run) {
  let message;
  try { run(); } catch (error) { message = error.message; }
  assert.ok(message, `Expected rejection for ${name}`);
  cases.push({ name, result: 'rejected as expected', message });
}
pass('Pinned report matches the committed Git bytes', () => assert.equal(codec.matchesFile(first, committed), true));
pass('First record encodes and decodes identically', () => assert.deepEqual(decoded, first));
pass('Revision 2 round trip preserves its predecessor', () => assert.deepEqual(codec.decode(codec.encode(second)), second));
pass('Valid revision advances the same repository path', () => assert.equal(codec.validateRevision(second, first, syntheticPoint), true));
pass('Byte change causes a digest mismatch', () => { const changed = Buffer.from(bytes); changed[0] ^= 1; assert.equal(codec.matchesFile(first, changed), false); });
pass('LF to CRLF conversion changes the file digest', () => assert.equal(codec.matchesFile(first, Buffer.from(bytes.toString('utf8').replaceAll('\n', '\r\n'))), false));
pass('Empty file is a valid SHA-256 input', () => { const record = codec.forFile(Buffer.alloc(0), source); assert.ok(codec.matchesFile(codec.decode(codec.encode(record)), Buffer.alloc(0))); });
pass('Same bytes produce identical encoded records', () => assert.equal(codec.encode(codec.forFile(bytes, source)), encoded));
reject('Unknown schema version', () => codec.encode({ ...first, schemaVersion: 2 }));
reject('Revision zero', () => codec.encode({ ...first, revision: 0 }));
reject('Revision overflow', () => codec.encode({ ...second, revision: 0x100000000 }));
reject('Missing predecessor for revision 2', () => codec.encode({ ...second, previous: undefined }));
reject('Predecessor attached to revision 1', () => codec.encode({ ...first, previous: syntheticPoint }));
reject('Digest has the wrong length', () => codec.encode({ ...first, fileSha256: '0x01' }));
reject('File length overflow', () => codec.encode({ ...first, fileBytes: 1n << 64n }));
reject('Mutable branch URL', () => codec.encode({ ...first, source: source.replace(commit, 'main') }));
reject('Traversal segment in URL', () => codec.encode({ ...first, source: source + '/../other.md' }));
reject('Skipped revision', () => codec.validateRevision({ ...second, revision: 3 }, first, syntheticPoint));
reject('Wrong predecessor OutPoint', () => codec.validateRevision(second, first, { ...syntheticPoint, index: 1 }));
reject('Revision for a different file', () => codec.validateRevision({ ...second, source: second.source.replace('week-08', 'other') }, first, syntheticPoint));
const packed = Buffer.from(encoded.slice(2), 'hex');
reject('Truncated Molecule record', () => codec.decode(packed.subarray(0, packed.length - 1)));
const wrongMagic = Buffer.from(packed); wrongMagic[32] ^= 1;
reject('Wrong application magic', () => codec.decode(wrongMagic));
const wrongVersion = Buffer.from(packed); wrongVersion.writeUInt16LE(2, 36);
reject('Unsupported schema in encoded bytes', () => codec.decode(wrongVersion));
const brokenUtf8 = Buffer.from(packed); brokenUtf8[brokenUtf8.length - 1] = 0xff;
reject('Invalid UTF-8 source bytes', () => codec.decode(brokenUtf8));
const lock = ccc.Script.from({ codeHash: '0x9bd7e06f3ecf4be0f2fcd2188b23f1b9fcc88e5d4b65a8637b17723bbda3cce8', hashType: 'type', args: '0x' + '11'.repeat(20) });
const estimate = data => {
  const cell = ccc.CellOutput.from({ lock }, data);
  const length = (data.length - 2) / 2;
  assert.equal(cell.capacity, BigInt(61 + length) * 100_000_000n);
  return { data_bytes: length, minimum_ckb: String(cell.capacity / 100_000_000n) };
};
const result = {
  recorded_at: new Date().toISOString(), execution: 'offline design checks', node: process.version,
  ccc: require('@ckb-ccc/core/package.json').version,
  fixture: { path: 'weekly-reports/week-08.md', commit, source, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length },
  cases, counts: { total: cases.length, passed: cases.filter(test => test.result === 'passed').length, rejected: cases.filter(test => test.result !== 'passed').length },
  first_record: { ...first, fileBytes: String(first.fileBytes), encoded, ...estimate(encoded) },
  revision_fixture: { synthetic: true, previous: syntheticPoint, encoded: codec.encode(second), ...estimate(codec.encode(second)) },
};
await mkdir(output, { recursive: true });
await writeFile(join(output, 'design-checks.json'), JSON.stringify(result, null, 2) + '\n', 'utf8');
console.log(`${result.counts.total} offline design cases passed (${result.counts.passed} positive, ${result.counts.rejected} expected rejections).`);
console.log(`Pinned report SHA-256 ${result.fixture.sha256}, ${bytes.length} bytes.`);
console.log(`First record: ${result.first_record.data_bytes} data bytes, ${result.first_record.minimum_ckb} CKB minimum.`);
console.log(`Revision fixture: ${result.revision_fixture.data_bytes} data bytes, ${result.revision_fixture.minimum_ckb} CKB minimum.`);
console.log('Revision fixtures use synthetic OutPoints. No transaction was built or submitted.');
