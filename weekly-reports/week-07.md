# Week 7 · Connecting a wallet and handling a transfer

December 4, 2026

Last week's lock exercise checked authorization at the node. This week I worked on the steps around signing, from connecting an account to showing the confirmed result. I built a small browser page and a local Devnet wallet using CCC's `SignerJsonRpc` and `SignerJsonRpcProviderSession`. The Node wallet holds a bundled OffCKB account, and the page asks for connection and signing approval. [Wallet connection guide](https://docs.ckbccc.com/en/docs/guides/connect-wallets)

Connecting showed the account address and balance. I cancelled the first 100 CKB signing request, and the page returned to a usable state with a cancellation message. The wallet returned `-32003`. An amount of 100 billion CKB then hit CCC's insufficient-capacity error before signing. Disconnecting cleared the account display, and reconnecting restored it.

After setting the amount back to 100 CKB and approving, the page showed the submitted hash and waited for confirmation. The recipient's output was live with exactly 100 CKB. The fee was 464 shannons, and the sender's balance fell by the amount plus that fee. [Transaction composition guide](https://docs.ckbccc.com/en/docs/guides/compose-transactions)

CCC retried some wallet requests and recovered their results through `get_result`. The log contains one approved signature and one chain broadcast. Reloading kept the same transaction hash. I also corrected the reload message from “submitted” to “checking the saved transaction,” then checked it again after restarting the server.

- [Source and reproduction steps](../exercises/week-07/README.md)
- [Protocol and RPC log](../evidence/week-07/wallet-flow.json)
- [Transaction verification](../evidence/week-07/verification.json) and [check output](../evidence/week-07/checks.txt)
- [Cancelled signing](../evidence/week-07/cancelled.jpg), [insufficient capacity](../evidence/week-07/insufficient.jpg), and [reload](../evidence/week-07/resumed.jpg)

![Confirmed transfer through the local Devnet wallet](../evidence/week-07/committed.jpg)
