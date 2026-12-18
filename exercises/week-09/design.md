# File record format

The tool will record a file's SHA-256 and byte length in a new Cell for each revision. It will save the confirmed transaction hash, output index, chain genesis, and owner lock hash in a receipt. A local file can then be compared with the record read from that receipt.

Each output uses the connected account's standard lock and has an empty type field. The application validates the record format and revision links. A new revision refers to the previous output without spending it. The owner can still spend either Cell later, so queries also need to support historical outputs through `get_transaction`.

| Molecule field | Type | Meaning |
| --- | --- | --- |
| `magic` | 4 bytes | ASCII `CKBP`, identifying this file record format |
| `schema_version` | uint16 LE | Format version, currently 1 |
| `revision` | uint32 LE | First revision is 1, subsequent links increase by one |
| `file_sha256` | 32 bytes | SHA-256 of the file's exact bytes |
| `file_bytes` | uint64 LE | Exact file length |
| `previous` | optional OutPoint | Prior revision's transaction hash and output index |
| `source` | Molecule Bytes | UTF-8 GitHub file URL pinned to a commit |

The codec limits source URLs to 512 UTF-8 bytes and accepts a commit SHA in the URL. The format stores file bytes exactly as supplied. Converting LF to CRLF creates a different digest. The locator helps find the file, and verification compares its bytes with the stored hash and length.

Revision checks resolve the predecessor, compare the repository and path, and require its revision plus one. The receipt's owner lock hash is compared with the output lock before treating the record as part of that owner's history. These are application checks. Ordinary CKB validation still permits competing records and divergent revision branches. The tool should show such conflicts explicitly.

The same network genesis, owner lock hash, and encoded record hash identify a local retry. Before sending, the tool saves signed transaction bytes and their hash. After a restart it queries that hash first. A separate confirmed duplicate can be returned as an existing record. This rule makes retries repeatable within the tool's known receipts.

For receipt lookup, first compare the node's genesis, then query the transaction and require a committed status. Check the output index, owner lock hash, schema, file length, and digest. A live-cell lookup is additional status information. A spent output can still carry a valid historical record.

The Week 8 Type ID exercise kept a stable identifier while replacing a Cell. This design uses explicit OutPoints to retain each version as a separate record. The tool's query path follows the receipt and predecessor links.

## Acceptance checks

The current [offline cases](../../evidence/week-09/design-checks.json) cover encoding, file matching, and revision validation. Their revision OutPoints are marked synthetic. The design has 24 passing cases, including expected rejections for an unknown schema, malformed bytes, skipped revisions, wrong predecessors, and a different file path.

The transaction prototype will need these additional end-to-end checks.

| Operation | Required observation |
| --- | --- |
| Create a record | Committed transaction, matching output data, saved receipt |
| Read and verify | Same genesis and owner, matching SHA-256 and byte length |
| Revise a file | New output, incremented revision, resolvable prior OutPoint |
| Retry a saved operation | Same transaction hash, one broadcast |
| Cancel signing or run out of capacity | Clear status and reusable controls |
| Wrong network, missing transaction, pending transaction, bad output index | Specific query error |
| Prior output spent | Historical data read from the committed transaction |

The sample first record occupies 201 data bytes and needs 262 CKB with a 20-byte standard lock argument. The revision fixture adds a 36-byte predecessor, giving 237 data bytes and 298 CKB. Those amounts cover occupied capacity. Transaction fees are calculated separately.
