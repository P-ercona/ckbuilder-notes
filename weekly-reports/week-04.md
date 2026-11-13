# Week 4 · Issuing and transferring an xUDT

November 13, 2026

Last week I wrote UTF-8 bytes into a Cell and spent it to create a replacement. This time I used the same readback approach for an amount. The first 16 bytes of a UDT Cell's data hold a little-endian integer. The type script identifies the token and checks its rules, and the Cell still needs CKB capacity. The [sUDT RFC](https://github.com/nervosnetwork/rfcs/blob/master/rfcs/0025-simple-udt/0025-simple-udt.md) covers the basic model. The [xUDT RFC](https://github.com/nervosnetwork/rfcs/blob/master/rfcs/0052-extensible-udt/0052-extensible-udt.md) adds a way to run extra scripts. I used the basic xUDT mode for this run.

I issued 1,000 units to a second Devnet account. Then I spent that Cell from the holder account, with no issuer input, and read back the two new Cells. The recipient had 250 units and the holder had 750. Both transactions were committed and both new Cells were live. The original Cell returned `unknown` after it was spent.

Before submitting the transfer, I ran `test_tx_pool_accept` with 250 going to the recipient and 751 going back to the holder. CKB rejected it with xUDT error `-52`. Dropping the change to 750 gave the intended split. I ran the exercise again with the saved checkpoint and it checked the same two transactions without resubmitting them. [CKB RPC reference](https://github.com/nervosnetwork/ckb/blob/v0.210.0/rpc/README.md#pool-test_tx_pool_accept)

- [Exercise and setup](../exercises/week-04/README.md)
- [RPC log with transaction hashes and the rejected preflight](../evidence/week-04/udt-rpc.json)
- [Replay output](../evidence/week-04/replay.txt)

![Devnet readback for issuance, transfer, and preflight](../evidence/week-04/udt-live.jpg)
