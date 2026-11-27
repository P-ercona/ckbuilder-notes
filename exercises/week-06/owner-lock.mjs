import { exit, SOURCE_INPUT, loadScriptHash } from '@ckb-js-std/bindings';
import { bytesEq, HighLevel } from '@ckb-js-std/core';

function main() {
  // The JS VM loader uses the first 35 argument bytes.
  const args = HighLevel.loadScript().args;
  if (args.byteLength !== 67) return 41;
  const ownerLockHash = args.slice(35);
  if (bytesEq(ownerLockHash, loadScriptHash())) return 43;
  const inputLocks = new HighLevel.QueryIter(HighLevel.loadCellLockHash, SOURCE_INPUT);
  for (const lockHash of inputLocks) {
    if (bytesEq(lockHash, ownerLockHash)) return 0;
  }
  return 42;
}

exit(main());
