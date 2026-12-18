# Week 9: protocols and a file record format

Read the [protocol notes](protocol-notes.md) and [record design](design.md). The runnable exercise encodes file records with Molecule, compares exact file bytes, checks revision links, and estimates occupied capacity.

Use Node.js 24, Git, and a clone with the Week 8 commit in its history. Install CCC in a local tools directory:

```powershell
npm install --prefix .local/week-09-tools @ckb-ccc/core@1.24.0
node exercises/week-09/check-design.mjs .local/week-09-tools
```

Run those commands from the repository root. Results go to `.local/week-09-evidence/design-checks.json`. An optional second argument changes the output directory; a third selects the Git clone used to read the pinned fixture. The file fixture is the committed [Week 8 report](../../weekly-reports/week-08.md).

The exercise checks 24 cases: eight successful operations or comparisons and sixteen expected input rejections. Revision 2 uses a synthetic OutPoint and source commit. Everything runs offline; no wallet, node, or funds are needed.

The schema is in [record.mol](record.mol), with its CCC codec in [record.mjs](record.mjs). The sample first record needs 262 CKB of occupied capacity; adding the predecessor needs 298 CKB. These figures assume a standard lock with a 20-byte argument and exclude transaction fees.

To view saved results:

```powershell
node exercises/week-09/view-design.mjs .local/week-09-evidence
```

Open `http://127.0.0.1:18922/` and stop the viewer with Ctrl+C. The [saved run](../../evidence/week-09/design-checks.json), [command output](../../evidence/week-09/checks.txt), and [screenshot](../../evidence/week-09/results.jpg) are from this week's exercise.
