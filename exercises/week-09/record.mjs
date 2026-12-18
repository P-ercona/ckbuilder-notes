import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function createRecordCodec(tools) {
  const require = createRequire(pathToFileURL(resolve(tools, 'package.json')));
  const { ccc, mol } = require('@ckb-ccc/core');
  const codec = mol.table({
    magic: mol.Byte4, schemaVersion: mol.Uint16, revision: mol.Uint32,
    fileSha256: mol.Byte32, fileBytes: mol.Uint64,
    previous: mol.option(ccc.OutPoint), source: mol.Bytes,
  });
  const magic = '0x434b4250'; // ASCII CKBP
  function validate(record) {
    assert.equal(record.schemaVersion, 1, 'Unsupported record schema');
    assert.ok(Number.isInteger(record.revision) && record.revision >= 1 && record.revision <= 0xffffffff, 'Revision must fit uint32 and start at 1');
    assert.match(record.fileSha256, /^0x[0-9a-f]{64}$/, 'SHA-256 must contain 32 bytes');
    assert.equal(typeof record.fileBytes, 'bigint', 'File length must be a bigint');
    assert.ok(record.fileBytes >= 0n && record.fileBytes <= 0xffffffffffffffffn, 'File length must fit uint64');
    assert.equal(typeof record.source, 'string');
    assert.ok(Buffer.byteLength(record.source, 'utf8') <= 512, 'Source exceeds 512 bytes');
    assert.match(record.source, /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/blob\/[0-9a-f]{40}\/[A-Za-z0-9_.\/-]+$/, 'Source must pin a GitHub file to a commit');
    const url = new URL(record.source);
    assert.equal(url.href, record.source, 'Source URL must be canonical');
    const path = record.source.split('/').slice(7);
    assert.ok(path.every(part => part && part !== '.' && part !== '..'), 'Source path must name a file');
    if (record.previous !== undefined) {
      assert.match(record.previous.txHash, /^0x[0-9a-f]{64}$/, 'Previous transaction hash must contain 32 bytes');
      assert.ok(Number.isInteger(record.previous.index) && record.previous.index >= 0 && record.previous.index <= 0xffffffff, 'Previous output index must fit uint32');
    }
    assert.equal(record.previous === undefined, record.revision === 1, 'Only revision 1 omits a predecessor');
    return record;
  }
  function encode(record) {
    validate(record);
    return ccc.hexFrom(codec.encode({ ...record, magic, source: ccc.hexFrom(Buffer.from(record.source, 'utf8')) }));
  }
  function decode(data) {
    const decoded = codec.decode(data);
    assert.equal(decoded.magic, magic, 'Unrecognized record magic');
    const source = new TextDecoder('utf-8', { fatal: true }).decode(ccc.bytesFrom(decoded.source));
    return validate({
      schemaVersion: Number(decoded.schemaVersion), revision: Number(decoded.revision),
      fileSha256: decoded.fileSha256, fileBytes: BigInt(decoded.fileBytes),
      previous: decoded.previous === undefined ? undefined : { txHash: decoded.previous.txHash, index: Number(decoded.previous.index) }, source,
    });
  }
  function forFile(bytes, source, revision = 1, previous) {
    assert.ok(bytes instanceof Uint8Array, 'Pass file bytes');
    return validate({ schemaVersion: 1, revision, fileSha256: '0x' + createHash('sha256').update(bytes).digest('hex'), fileBytes: BigInt(bytes.byteLength), previous, source });
  }
  function matchesFile(record, bytes) {
    validate(record);
    assert.ok(bytes instanceof Uint8Array, 'Pass file bytes');
    return record.fileBytes === BigInt(bytes.byteLength) && record.fileSha256 === '0x' + createHash('sha256').update(bytes).digest('hex');
  }
  function validateRevision(record, predecessor, predecessorPoint) {
    validate(record);
    validate(predecessor);
    assert.deepEqual(record.previous, predecessorPoint, 'Predecessor OutPoint does not match');
    assert.equal(record.revision, predecessor.revision + 1, 'Revision must increase by one');
    const filePath = source => source.replace(/\/blob\/[0-9a-f]{40}\//, '/blob/');
    assert.equal(filePath(record.source), filePath(predecessor.source), 'Revision belongs to a different file');
    return true;
  }
  return { encode, decode, forFile, matchesFile, validateRevision };
}
