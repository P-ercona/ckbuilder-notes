# Week 8 · Molecule bytes and Type ID

December 11, 2026

This week I unpacked the bytes behind the scripts used in the earlier exercises. Four `Script` encodings matched a manual Molecule table layout and decoded back to their original values. Five damaged encodings were rejected, covering truncation, size, offsets, argument length, and an invalid hash type. I also checked that an absent witness lock and an empty witness lock produce different bytes. [Molecule specification](https://github.com/nervosnetwork/rfcs/blob/master/rfcs/0008-serialization/0008-serialization.md)

I read the Rust Type ID implementation from the same CKB version as the Devnet. It checks the argument length, limits the matching input/output counts, and checks the creation hash when the group has no input. The creation hash combines the first serialized `CellInput` and the output index in little-endian form. [CKB 0.210.0 Type ID source](https://github.com/nervosnetwork/ckb/blob/v0.210.0/script/src/type_id.rs)

The node rejected 31-byte args with `-1`, a wrong creation hash with `-3`, and duplicate outputs with `-2`. The valid creation and update both committed. The update kept the same type script and changed the text to `Type ID: café / v2`. Looking up that Type ID returned one live Cell.

I reran the Week 6 JavaScript owner lock on a fresh Cell. Another account was rejected with `42`, a damaged owner signature was rejected with `-11`, and the valid spend committed. Later, the Type ID exercise spent the returned owner output. That exposed a replay check which still expected it to be live. I fixed the runner to verify its lock and capacity from the committed transaction when the live-cell response is `unknown` or `dead`. Both checkpoints then replayed without new submissions.

- [Source and reproduction steps](../exercises/week-08/README.md)
- [Molecule results](../evidence/week-08/serialization.json) and [Type ID RPC log](../evidence/week-08/type-id-rpc.json)
- [JavaScript lock regression](../evidence/week-08/lock-regression/lock-rpc.json) and [replay after its output was spent](../evidence/week-08/lock-regression/replay-rpc.json)
- [Commands and exit codes](../evidence/week-08/checks.txt)

![Molecule checks, Type ID update, and owner-lock regression](../evidence/week-08/results.jpg)
