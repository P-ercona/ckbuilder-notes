# Week 5 exercises

Create a text Spore on the local Devnet, look it up by ID, and transfer it to another bundled account. The script checks the owner lock and exact content before and after the transfer.

This run used Node.js 24.22.1, CKB 0.210.0, OffCKB 0.4.13, CCC 1.24.0, and `@ckb-ccc/spore` 1.6.17. Install the Spore tools separately from OffCKB to keep their dependencies together.

```powershell
npm install --prefix .local/week-05-tools --save-exact @ckb-ccc/core@1.24.0 @ckb-ccc/spore@1.6.17 --no-audit --no-fund
$sporeTools = (Resolve-Path '.local/week-05-tools').Path
```

Follow the [Week 1 setup](../week-01/README.md) to install OffCKB, set `$offckbCli`, and start the Devnet. Run these commands from the repository root.

```powershell
node --check exercises/week-05/spore.mjs
node --check exercises/week-05/view-spore.mjs
node exercises/week-05/spore.mjs $offckbCli $sporeTools
node exercises/week-05/view-spore.mjs $sporeTools .local/week-05-evidence/spore-rpc.json
```

Open `http://127.0.0.1:18918/` for a fresh RPC read. Stop the viewer with Ctrl+C, then use the Week 1 shutdown instructions to stop the Devnet.

The exercise checks the genesis hash before loading the bundled Devnet accounts. It gets the deployed Spore script from OffCKB's Lumos export and checks its code against OffCKB's bundled binary. That deployment uses a different binary from CCC's default public-testnet Spore V2 configuration.

Signed transactions and the object ID are saved under `.local/week-05-run`. Rerunning with the same checkpoint and chain data checks the existing transactions. The default output directory is `.local/week-05-evidence`, keeping a fresh run separate from the published evidence.

- [RPC requests, responses, and object ID](../../evidence/week-05/spore-rpc.json)
- [Syntax checks and checkpoint replay](../../evidence/week-05/replay.txt)
- [Live lookup screenshot](../../evidence/week-05/spore-live.jpg)
