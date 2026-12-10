# EMS-004 — the Explorer

The series that finishes the frontend, whole, before any new feature is wired (the Regent,
2026-11-24), as a series of its own (FE-2 b, 2026-12-09). The spec is
[`EMS-004.pgml`](EMS-004.pgml), the measured batch is
[`INTAKE-FRONTEND.md`](../INTAKE-FRONTEND.md) §2 and its answers §5. Each ORD is a folder
`ORD-####/` holding the bundle `--bundle` writes, and the count is this series' own.

The series' configuration is [`EMS.json`](EMS.json), drafted by the session on 2026-12-09
with the interface's conventions the Regent answered the same day (SC-1, SC-3, SC-4): it
waits for the Regent to read it, and `--bundle` carries it into every Order bundled here.

## The open Order

[`ORD-0001`](ORD-0001/ORD-0001.xml), the way back through the relay, is open: the Regent
confirmed its draft on 2026-12-10, and the Rust `--bundle` wrote it from
[`drafts/ORD-0001.pgml`](drafts/ORD-0001.pgml) with the series' `EMS.json` inside, one `ask`,
the `UnboundReference` of its `[ref'EMS']`, the claim the manifest answers in `relates`.

The drafts of `ORD-0003` and `ORD-0004` are confirmed the same day and not bundled: the bundle
numbers an Order by the next free number of the series, so they are bundled after `ORD-0002`,
whose draft waits for the Regent to confirm it, the three in order (NUM-1 b). The draft of
`ORD-0008`, the first spans Order, the Rust only (EX-1 b), waits for him the same way. All the
drafts are in [`drafts/`](drafts/). The spec and the `EMS.json` are drafts of 2026-12-09.

## The queue

| ORD | what it commissions | from the batch | depends on | stands on |
|---|---|---|---|---|
| `ORD-0001` | the way back through the relay: `fromAST` in `glyph-protocol`, held by the oracle | F2 | — | nothing |
| `ORD-0002` | the page by the relay only: the JS engine leaves `PAGE` | F3 | 0001 | 0001 |
| `ORD-0003` | the window: `glyph-shell` on `tauri` | F1 | — | nothing |
| `ORD-0004` | the series on the served origin | F4 | — | nothing |
| `ORD-0005` | the EMS surface, step 11, and the `-Repair-` menu | F5 | 0002, 0004 | 0002, 0004 |
| `ORD-0006` | the screens' points | F6 | 0005 | 0005 |
| `ORD-0007` | the PIN selector of step 7, and its tooltip | step 7 | 0005 | 0005 |
| `ORD-0008` | a span on every diagnostic of T and N | `DIAG-SPANS` | — | nothing |
| `ORD-0009` | a span on every diagnostic of R, P, L and D | `DIAG-SPANS` | 0008 | 0008 |

[`EMS-003/ORD-0006`](../EMS-003/queued/ORD-0006/ORD-0006.xml), F7, stays in `EMS-003` and
opens after `ORD-0005`.

## The version, computed at once

The frontend digit moves with each Order that moves the interface (FE-4 b), and the `minor`
digit with each Order that moves the rest, the first spans Order among them (VER-1 b). In the
order of the queue, from 4.7.10.09:

| closes | moves | lands on |
|---|---|---|
| `ORD-0001` | `minor` | 4.7.10.10 |
| `ORD-0002` | frontend | 4.8.10.10 |
| `ORD-0003` | frontend | 4.9.10.10 |
| `ORD-0004` | `minor` | 4.9.10.11 |
| `ORD-0005` | frontend | 4.10.10.11 |
| `EMS-003/ORD-0006` | frontend | 4.11.10.11 |
| `ORD-0006` | frontend | 4.12.10.11 |
| `ORD-0007` | frontend | 4.13.10.11 |
| `ORD-0008` | `minor` | 4.13.10.12 |
| `ORD-0009` | `minor` | 4.13.10.13 |

`ORD-0007` is counted above as the interface's only. By PS-1 c and PX-2 a (2026-12-10) it
also gives any command an `id` and writes `ref` on `<pin>`, so the emitted changes form and
the grammar gains a construct, which moves the `release` digit ([`.changelog/`](../../.changelog/README.md));
VER-2 in the [`.plan`](../../.plan/README.md) asks how it moves, and the table holds until he answers.

The batch closes at 4.13.10.13 whatever the order: six Orders move the frontend digit and
four the `minor`. An Order that closes out of this order takes the next number of its digit
when it closes, and the rows below it shift.

## Closed Orders

None.
