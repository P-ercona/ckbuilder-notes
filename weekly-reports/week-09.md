# Week 9: channels, protocols, and the file record design

December 18, 2026

I started with last week's Type ID and Molecule work. Type ID gives a Cell a stable identifier across updates; a file digest identifies the exact bytes of a particular version. That distinction helped settle the storage model for the project.

I read the Fiber and Perun repositories, then looked through the handbook's DAO, SSRI, RGB++, and iCKB topics. Fiber focuses on routing payments through channels. Perun provides a channel backend and contracts for signed states and dispute settlement. Both involve a channel lifecycle that the file record tool does not currently need. The [reading notes](../exercises/week-09/protocol-notes.md) link the sources and explain the other protocols' roles.

The project will record each file version in a new Cell, with the SHA-256, byte length, commit-pinned source URL, and previous version's OutPoint. A receipt will identify the network and output to query. The owner can spend a record Cell later, so lookup will also read historical transaction outputs. The [design](../exercises/week-09/design.md) covers these rules and the transaction checks still needed.

I implemented the Molecule schema and codec, then used the committed Week 8 report as the file fixture. All 24 offline cases passed: eight checks and sixteen expected rejections. Changing a byte or converting LF to CRLF changes the digest. Malformed records, unsupported schemas, skipped revisions, and incorrect predecessor links were rejected. The first record is 201 bytes and needs 262 CKB of occupied capacity; the revision fixture needs 298 CKB.

This run was offline, with synthetic revision OutPoints. Next I will connect the format to a Devnet create/query/verify flow and save receipts from confirmed transactions.

[Code and reproduction commands](../exercises/week-09/README.md) · [Raw results](../evidence/week-09/design-checks.json) · [Command output](../evidence/week-09/checks.txt) · [Screenshot](../evidence/week-09/results.jpg)
