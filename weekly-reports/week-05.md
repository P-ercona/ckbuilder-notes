# Week 5 · Creating and moving a Spore

November 20, 2026

Last week's xUDT exercise checked amounts across a transfer. This week I followed a single digital object by its Spore ID and checked the content and owner lock at each end. I used a plain-text Spore with the content `CKBuilder week 5: café on-chain.` followed by a newline. The content type and bytes are packed into the Cell data. The type script carries the object's ID, and the lock script controls who can spend it. [CCC Spore guide](https://docs.ckbccc.com/en/docs/guides/spore-protocol)

The first attempt stopped before sending anything because I compared the local contract with CCC's default public-testnet binary. Their hashes differ. I switched that check to OffCKB's bundled binary and used the deployment exported by the local node tools. I also fixed the input conversion used to check the ID after creation. The saved transaction let me continue from the existing object.

Creation and transfer both committed. The Spore ID stayed `0xb49ffd905addc3a273be64ccccdf423e0926472c9315ce67868e79d55d8eca74`. Looking it up returned exactly one live Cell owned by the recipient. The old Cell returned `unknown` after the transfer.

The packed data matched byte for byte before and after the move. Decoding it returned all 34 UTF-8 bytes, including the accented character and final newline. The content's SHA-256 was `320eae0f416bc89cd141bdb54226e8d873a59b56d37f219087d70254333ab29a`. The current Cell holds 208 CKB of capacity. A checkpoint replay passed without sending another transaction.

- [Exercise source and reproduction commands](../exercises/week-05/README.md)
- [Transaction hashes and raw RPC results](../evidence/week-05/spore-rpc.json)
- [Syntax checks and replay output](../evidence/week-05/replay.txt)

![Spore ID, decoded content, and owner after transfer](../evidence/week-05/spore-live.jpg)
