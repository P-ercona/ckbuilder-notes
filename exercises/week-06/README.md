# Week 6 exercises

The owner lock requires an input whose lock hash matches the 32-byte owner argument. That input's standard secp256k1 lock verifies its signature. The exercise deploys the bundled JavaScript, funds a 200 CKB Cell, checks two rejected preflights, and submits the valid spend.

This run used Node.js 24.22.1, CKB 0.210.0, OffCKB 0.4.13, CCC 1.24.0, `@ckb-js-std/core` 1.0.1, `@ckb-js-std/bindings` 1.0.0, and esbuild 0.27.7. Follow the [Week 1 setup](../week-01/README.md) to install OffCKB, set `$offckbCli`, and start the Devnet. Run from the repository root in PowerShell.

```powershell
npm install --prefix .local/week-06-tools --save-exact @ckb-ccc/core@1.24.0 @ckb-js-std/core@1.0.1 @ckb-js-std/bindings@1.0.0 esbuild@0.27.7 --no-audit --no-fund
$lockTools = (Resolve-Path '.local/week-06-tools').Path
node exercises/week-06/build.mjs $lockTools
node exercises/week-06/check-lock.mjs $offckbCli $lockTools
node exercises/week-06/view-lock.mjs .local/week-06-evidence/lock-rpc.json
```

Open `http://127.0.0.1:18919/` for live transaction and Cell lookups alongside the saved preflight results. Stop the viewer with Ctrl+C and follow the Week 1 instructions to stop the Devnet.

The JavaScript VM comes from OffCKB's local deployment. Its arguments contain 2 bytes of loader flags, the 32-byte hash of `owner-lock.js`, a one-byte resource hash type, and the 32-byte owner lock hash. Both the VM and JavaScript resource are included as dependencies when spending the Cell. The bundle includes the MIT-licensed `@ckb-js-std/core` library from [ckb-js-vm](https://github.com/nervosnetwork/ckb-js-vm).

The default evidence directory is `.local/week-06-evidence`. Signed transactions and preflight results are saved in `.local/week-06-run` before the valid spend is sent. Rerunning with the same checkpoint and chain data checks the existing transactions. Keep the deployed contract bytes for that checkpoint.

| Case | Observed result |
| --- | --- |
| Different account supplies the extra input | Custom lock rejects with code `42` |
| Owner input has a zeroed signature | Standard lock rejects with code `-11` |
| Owner input has a valid signature | Preflight accepts and the spend commits |

- [Lock source](owner-lock.mjs) and [deployed bundle](owner-lock.js)
- [Build, run, and replay output](../../evidence/week-06/replay.txt)
- [Successful run output](../../evidence/week-06/run.txt)
- [Raw transactions and preflight responses](../../evidence/week-06/lock-rpc.json)
- [Screenshot](../../evidence/week-06/lock-live.jpg)
