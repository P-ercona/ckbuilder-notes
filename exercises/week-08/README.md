# Week 8 exercises

The exercises cover Molecule byte layouts, Type ID creation and replacement, and a fresh run of the JavaScript owner lock from Week 6. For the Rust side, I followed [CKB 0.210.0's Type ID implementation](https://github.com/nervosnetwork/ckb/blob/v0.210.0/script/src/type_id.rs) and tested its checks through the running node.

This run used Node.js 24.22.1, CKB 0.210.0, OffCKB 0.4.13, and CCC 1.24.0. Follow the [Week 1 setup](../week-01/README.md) to install OffCKB, set `$offckbCli`, and start the Devnet. Install CCC in a local tools directory and run from the repository root in PowerShell.

```powershell
npm install --prefix .local/week-08-tools --save-exact @ckb-ccc/core@1.24.0 --no-audit --no-fund
$tools = (Resolve-Path '.local/week-08-tools').Path
node exercises/week-06/check-lock.mjs $offckbCli $tools .local/week-08-evidence/lock-regression .local/week-08-lock-regression
node exercises/week-08/serialization.mjs $tools
node exercises/week-08/type-id.mjs $offckbCli $tools
node exercises/week-08/view-results.mjs .local/week-08-evidence
```

The first command reuses the published Week 6 lock bundle. The Type ID exercise uses the node's built-in Type ID script. It signs each negative test separately so a bad lock signature cannot mask the intended type-script failure.

| Type ID preflight | Expected error |
| --- | --- |
| Args contain 31 bytes | `-1` |
| Creation args do not match the first input and output index | `-3` |
| Two outputs carry the same Type ID | `-2` |

The valid transactions create a 200 CKB Cell and replace its UTF-8 data while keeping the full type script. The runner derives the ID from a 44-byte `CellInput` plus an eight-byte output index, then checks that only one matching Cell remains live.

The serialization runner compares CCC's output with a manually constructed `Script` table, decodes it, and checks four argument payloads. It also tries five malformed encodings and distinguishes an absent witness lock from an empty one. [Molecule specification](https://github.com/nervosnetwork/rfcs/blob/master/rfcs/0008-serialization/0008-serialization.md)

Signed transactions and saved preflights stay in `.local/week-08-type-id` and `.local/week-08-lock-regression`. Rerunning with those checkpoints rereads the committed transactions. A later transaction can spend a returned owner output, so the Week 6 runner now checks the committed output when the live-cell lookup returns `unknown` or `dead`.

Open `http://127.0.0.1:18921/` to view fresh RPC reads alongside the saved test results. Stop the viewer with Ctrl+C, then follow Week 1's shutdown instructions.

- [Serialization results](../../evidence/week-08/serialization.json)
- [Type ID preflights and transactions](../../evidence/week-08/type-id-rpc.json)
- [Fresh lock regression](../../evidence/week-08/lock-regression/lock-rpc.json) and [its later replay](../../evidence/week-08/lock-regression/replay-rpc.json)
- [Commands and exit codes](../../evidence/week-08/checks.txt)
- [Screenshot](../../evidence/week-08/results.jpg)
