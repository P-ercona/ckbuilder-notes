# Week 4 exercises

The exercise uses three of OffCKB's bundled Devnet accounts. One issues 1,000 xUDT units, one holds them, and one receives 250. The sender gets the other 750 units back in a change Cell.

Start the local Devnet using the [Week 1 setup](../week-01/README.md). These results came from CKB 0.210.0, OffCKB 0.4.13, Node.js 24.19.0, and CCC 1.14.0. Run from the repository root in PowerShell with `$offckbCli` set as described in the setup.

```powershell
node --check exercises/week-04/udt.mjs
node --check exercises/week-04/view-udt.mjs
node exercises/week-04/udt.mjs $offckbCli .local/week-04-evidence
node exercises/week-04/view-udt.mjs .local/week-04-evidence/udt-rpc.json
```

The script checks the Devnet genesis and uses the system scripts exported by OffCKB. It saves the signed transactions and the preflight result in `.local/week-04-run/checkpoint.json`. Rerun with the same checkpoint and chain data to check the existing transactions. Use a fresh output directory to keep the published run intact.

Open `http://127.0.0.1:18917/` for live transaction and Cell lookups alongside the saved preflight response. Press Ctrl+C to stop the viewer and follow the Week 1 shutdown instructions for the Devnet.

- [Original RPC requests and responses](../../evidence/week-04/udt-rpc.json)
- [Syntax checks and checkpoint replay](../../evidence/week-04/replay.txt)
- [Live lookup screenshot](../../evidence/week-04/udt-live.jpg)
