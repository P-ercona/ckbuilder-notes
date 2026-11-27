# Week 6 · A simple owner lock

November 27, 2026

Last week I checked the owner lock on a transferred Spore. This week I wrote a small lock that requires another input with a specified owner lock hash. The standard lock on that input checks the signature. Both locks run when the transaction spends their Cells. [Intro to Script](https://docs.nervos.org/docs/script/intro-to-script)

I used JavaScript with the VM already deployed by OffCKB. The lock skips the loader's first 35 argument bytes, reads the owner hash, and scans the input lock hashes for a match. I bundled it with esbuild and put the bundle in a separate code Cell. The spend includes both that Cell and the VM as dependencies. [JavaScript quick start](https://docs.nervos.org/docs/script/js/js-quick-start), [JS VM arguments](https://docs.nervos.org/docs/script/js/js-vm)

The build initially failed because I imported high-level helpers directly. Using the library's `HighLevel` namespace fixed the imports. I then checked a 200 CKB Cell under the new lock.

| Attempt | Result |
| --- | --- |
| Another account signs an extra input | Rejected by the custom lock with `42` |
| Owner input is present, but its signature is zeroed | Rejected by the standard lock with `-11` |
| Owner input and signature are valid | Accepted, then committed |

My test initially expected `-31` for the zeroed signature. The actual node response was `-11`, at input 1's standard lock, so I corrected the assertion. The other-account test failed at input 0's custom lock. Those two responses show where each check ran.

The valid spend returned 200 CKB to the owner. Its output is live and the original locked Cell now returns `unknown`. Rebuilding produced identical contract bytes, and a checkpoint replay checked the same two transactions without submitting another.

- [Source and reproduction commands](../exercises/week-06/README.md)
- [Raw RPC responses and transaction hashes](../evidence/week-06/lock-rpc.json)
- [Run output](../evidence/week-06/run.txt) and [build/replay output](../evidence/week-06/replay.txt)

![Owner lock preflights and confirmed spend](../evidence/week-06/lock-live.jpg)
