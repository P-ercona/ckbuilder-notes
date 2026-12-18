# Protocol reading notes

Read on December 18, 2026. The [source list](../../evidence/week-09/sources.json) pins the GitHub documents used below. This week's work was document reading and offline record-format checks.

## Fiber and Perun

| | Fiber | Perun on CKB |
| --- | --- | --- |
| Main use | Route payments through a network of funded channels | Build applications around signed channel states |
| Off-chain activity | Payments update channel balances; HTLCs support routing | Participants agree and sign updated states through go-perun |
| CKB's role | Funding, settlement, and channel contract enforcement | Channel and funds contracts handle settlement and disputes |
| Integration work | Operate a node, manage channels and routing liquidity | Integrate the backend, participants, state handling, and dispute workflow |

Fiber's README describes a node-based payment network with routing and watchtower support. It is relevant if a project needs repeated payments. See the [Fiber README](https://github.com/nervosnetwork/fiber/blob/c693541dfc177cd3a9bbdbac9fbd294c9482d56a/README.md).

Perun separates its CKB backend from its on-chain contracts. I found it useful to read both: the backend handles the application-facing channel lifecycle, while the contract repository describes the state machine and funds lock used for settlement. A signed off-chain update still needs a dispute path when participants disagree. See the [backend](https://github.com/perun-network/perun-ckb-backend/blob/5cba9c413a4cc8ede9fb8eda8347d7bebf2d73a1/README.md) and [contracts](https://github.com/perun-network/perun-ckb-contract/blob/079597bbb89d891409da6675bc8ede2e8249e77d/README.md).

## Other protocol directions

| Topic | What I took from the reading | Relevance to the file record tool |
| --- | --- | --- |
| [Nervos DAO](https://github.com/nervosnetwork/rfcs/blob/37d0c2537bfb7bc9285b1715632c7ffbd785dfa9/rfcs/0023-dao-deposit-withdraw/0023-dao-deposit-withdraw.md) | Deposit and withdrawal have separate transaction rules. Withdrawal includes a prepare phase and maturity checks. | File records need available capacity. DAO funds have a withdrawal lifecycle that the tool would otherwise have to manage. |
| [SSRI](https://github.com/ckb-devrel/ssri-server/blob/7cfcace6979d773f376919f57fd6441a591dedfb/README.md) | Scripts can expose callable methods such as `SSRI.get_methods`; an executor runs them off-chain. | A possible way to expose a richer interface if this project later has its own script. The current codec runs locally. |
| [RGB++](https://github.com/utxostack/RGBPlusPlus-design/blob/e0a5f3969b76d2e1fcb9e99a8da0282f38b3a172/docs/light-paper-en.md) | The design maps Bitcoin UTXOs to CKB Cells and introduces proof and transaction dependencies between the chains. | The current use case can stay within CKB and avoid a Bitcoin transaction dependency. |
| [iCKB](https://github.com/ickb/whitepaper/blob/ec73a5f8fd9bef8c4d62e8015c72948841e45201/README.md) | A pool and token representation make DAO positions usable through a different flow. Exits depend on available deposits and their maturity. | Useful background on DAO-related applications; file verification does not need a tokenized deposit. |

## Project decision

The first version will store a file's SHA-256, byte length, commit-pinned source URL, and revision link in ordinary CKB Cells. Each revision gets a new output and points to the previous OutPoint. The user keeps a receipt for querying the committed transaction and comparing a local file.

The immediate work is small enough to exercise the Cell model, wallet signing, capacity calculation, and RPC queries together. Channel funding, payment routing, and cross-chain proofs would add services that this file-verification flow does not currently use. The [record design](design.md) spells out the format, retry behavior, and remaining transaction checks.
