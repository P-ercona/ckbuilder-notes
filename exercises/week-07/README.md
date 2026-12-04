# Week 7 exercises

A browser transfer page connects to a local Devnet wallet through CCC's JSON-RPC signer protocol. The wallet runs in Node with a bundled OffCKB account. Connection and signing requests open a confirmation dialog in the page.

This run used Node.js 24.22.1, CKB 0.210.0, OffCKB 0.4.13, CCC 1.24.0, and esbuild 0.27.7. Follow the [Week 1 setup](../week-01/README.md) to install OffCKB, set `$offckbCli`, and start the Devnet. Run from the repository root in PowerShell.

```powershell
npm install --prefix .local/week-07-tools --save-exact @ckb-ccc/core@1.24.0 esbuild@0.27.7 --no-audit --no-fund
$walletTools = (Resolve-Path '.local/week-07-tools').Path
node exercises/week-07/server.mjs $offckbCli $walletTools
```

Open `http://127.0.0.1:18920/` and connect the wallet. The page shows the account address and its balance. Review a 100 CKB transfer and cancel signing. Then enter `100000000000` CKB and review again to exercise the insufficient-capacity path. Restore `100`, approve signing, and wait for the committed result. Disconnect and reconnect to check that the account state resets. Refresh after confirmation to read the saved transaction.

The server builds the browser module on startup and checks the Devnet genesis before loading the bundled accounts. It keeps the private key in the Node process. The page uses `SignerJsonRpc`, and the wallet uses `SignerJsonRpcProviderSession` with a confirmation callback. Cancelling returns CCC's `UserRejected` code `-32003`. Input selection raises `ErrorTransactionInsufficientCapacity` when the amount exceeds available capacity.

Signed transaction bytes are saved in `.local/week-07-run/checkpoint.json` before broadcast. A saved transfer is resumed on page load. The default evidence directory is `.local/week-07-evidence`. The published run used `evidence/week-07` as the third server argument.

Run the read-only verification in another terminal while the Devnet is running. Pass the evidence directory used by the server.

```powershell
node exercises/week-07/verify.mjs $walletTools .local/week-07-evidence
```

Press Ctrl+C to stop the server. Follow the Week 1 shutdown instructions to stop the Devnet.

- [Browser source](app.mjs), [page](index.html), and [wallet server](server.mjs)
- [Wallet decisions, protocol responses, and chain RPC log](../../evidence/week-07/wallet-flow.json)
- [Verified transaction and fee](../../evidence/week-07/verification.json)
- [Commands and exit codes](../../evidence/week-07/checks.txt)
- [Cancellation](../../evidence/week-07/cancelled.jpg), [insufficient capacity](../../evidence/week-07/insufficient.jpg), [confirmation](../../evidence/week-07/committed.jpg), and [reload](../../evidence/week-07/resumed.jpg)
