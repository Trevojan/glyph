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

[`ORD-0001`](open/ORD-0001/ORD-0001.xml), the way back through the relay, is open: the Regent
confirmed its draft on 2026-12-10, and the Rust `--bundle` wrote it from
[`drafts/ORD-0001.pgml`](drafts/ORD-0001.pgml) with the series' `EMS.json` inside, one `ask`,
the `UnboundReference` of its `[ref'EMS']`, the claim the manifest answers in `relates`.
It is built and committed as `37bd4fb` (2026-12-11) and waits for the Regent's review: both
protocols answer `fromAST`, `protocol.json` records 8 119 requests, 232 of them `fromAST`,
seen failing in the Rust before the code, and the transport swaps `toAST` and `fromAST`, so
an edit on the plane behind the relay calls nothing of the JS core (`RL-23`, `RL-24`). The
Regent ratified it on 2026-12-11; it closes on the `minor` digit, 4.7.10.10, once VER-3 says how
the `engine` of this series' `EMS.json` moves with it ([`.plan`](../../.plan/README.md)).

[`ORD-0004`](drafts/ORD-0004.pgml), the series on the served origin, is built ahead of its
bundle and committed as `199215e` (2026-12-11, the Regent's order of the same day): `glyph
--serve --orders <folder>` answers `/orders`, the reads and the three runs, each run what the
command line answers, and a path outside the folder refused as `OutsideFolder`
(`rust/crates/glyph-cli/tests/series.rs`, 5 of 5 seen failing before the code). It is bundled
after `ORD-0002` (NUM-1 b); the Regent ratified it, and its two proposals, on 2026-12-11.

[`ORD-0002`](drafts/ORD-0002.pgml), the page by the relay only, is built ahead of its
bundle (2026-12-23) by PG-1 c of 2026-12-17: both protocols answer `ck`, the digest the page
names what it merged by; `glyph-transport.js` builds the `GlyphCore` the interface reads from
the relay, the engine's tables and `esc`, `xesc` and `walk` on the page's side; the JS engine
and its data leave `PAGE` in `app.rs`, and the page opened from disk says it needs the app.
`rust/crates/glyph-cli/tests/app.rs` holds that the served page answers no file of the JS
engine, seen failing before the code. Its draft waits for the Regent's confirmation.

[`ORD-0003`](drafts/ORD-0003.pgml), the window, is built ahead of its bundle (2026-12-22):
`glyph-shell` stands in [`shell/`](../../../shell/Cargo.toml), a workspace of its own on
`tauri =2.13.1` with its `Cargo.lock`, builds into `rust/target` beside `glyph`, opens one
native window on the engine's `127.0.0.1` page and refuses any other address. `glyph --serve`
opens it ahead of Edge and stops when it ends; `--install` copies it beside the installed
copy, and `--uninstall` takes it back. Its tree, 212 crates at depth 17 on Windows, grades
`fix`, and the ADR admits it ([`INTAKE-EXPLORER.md`](../INTAKE-EXPLORER.md) §3.1). Its val,
the installed Explorer in the shell and no engine left after the last window, waits for the
Regent's machine, and SH-1 for his answer: the moulds saved in the Edge window stay in Edge's
profile, and the shell keeps its own storage.

The drafts of `ORD-0003` and `ORD-0004` are confirmed the same day and not bundled: the bundle
numbers an Order by the next free number of the series, so they are bundled after `ORD-0002`,
whose draft waits for the Regent to confirm it, the three in order (NUM-1 b). All the
drafts are in [`drafts/`](drafts/). The spec and the `EMS.json` are drafts of 2026-12-09.

[`ORD-0008`](drafts/ORD-0008.pgml), the first spans Order, the Rust only (EX-1 b), is built
ahead of the confirmation of its draft and committed as `52bb7ea` (on the Regent's word of
2026-12-17, *"proceed what you might code until blocking questions"*): the 22 codes of T and
N carry `at` in the Rust — the token for T, the node for N, the literal for an unbound
reference, from the `[off]` to the end for an `[off]` left open, and the call for what an
expanded body raises (D3 a). The testkit names the spans as a known difference, so the oracle
holds every other byte. `rust/crates/glyph-parse/tests/spans.rs`, one probe a code (22 of 22)
and a body pointing at its call, was seen failing before the code, and the parse oracle holds
every diagnostic of T and N over its 485 runs to a span inside the source (538 of them). It
is bundled once he confirms the draft, and closes on the `minor` digit.

[`ORD-0009`](drafts/ORD-0009.pgml), the second spans Order, the Rust only (EX-1 b), is drafted
and built ahead of the confirmation of its draft, committed as `d29c22e` (2026-12-23, on the
same word): the rules, the templates, a logic block and the document carry `at` — the second of
two nodes (D2 a), the call the author wrote at any depth of its expansion (D3 a), the line of
the block, and the culprit of the document (D4 a). What the answers leave to the Order, the
draft states: a name used and never defined points at the first line that reads it, and `;`
closing many commands at the outermost one left open. A diagnostic a body raised points at the
call whatever its code, the five codes the JS spans included. `spans.rs` holds a probe for every
code of the four groups, seen failing before the code, and the parse oracle holds all 818
diagnostics of its 485 runs, in both languages, to a span inside the source. It is bundled after
`ORD-0008`, once he confirms the draft, and closes on the `minor` digit.

[`ORD-0005`](drafts/ORD-0005.pgml), the EMS surface, is drafted, and the part no question blocks
is built ahead of its bundle and committed as `0401ebf` (2026-12-23, on the same word): the card
*Orders* shows the series by title and category, loads an Order or a spec, starts an Order from the
conventions of its series, emits it, and offers *Move to*, *Add to EMS*, *Move to category* and *Remove* under
`-Repair-`, each shown before it is confirmed. `GET /orders` answers the NEM and the repair queue
for it. The categories it reads are committed as `96e6ea5`
([`INTAKE-ORDER-STATES.md`](../INTAKE-ORDER-STATES.md) §8). The answers of 2026-12-26 to [`INTAKE-EMS-SURFACE.md`](../INTAKE-EMS-SURFACE.md) §3
are built too: a new Order lands in `open/`, as `dee3982` (ST-6 a), and a series is started, an
Order saved, the folder named once and the drafts kept, as `ad38352` (EM-1 a, EM-2 c, EM-3 a,
EM-4 b). It is bundled once he confirms the draft.

[`ORD-0006`](drafts/ORD-0006.pgml), the screens' points, is drafted, and is built ahead of its
bundle and of `ORD-0005`, committed as `ed445e6` (2026-12-24, on the same word): the dark theme
in the palette of the conventions, held by `SF-09`, and the `def` of each command whole in the
vocabulary and on the hover, by the call `defs`, the Rust only. SC-1 a and SC-2 a ask no new
code. The page has one theme, as `be4c22b` (2026-12-26, SC-5 a of [`INTAKE-FRONTEND.md`](../INTAKE-FRONTEND.md) §8).

[`ORD-0007`](drafts/ORD-0007.pgml), the PIN selector, is drafted, and the part no question blocks
is built ahead of its bundle and of `ORD-0005`, committed as `8e5ac51` (2026-12-24, on the same
word), the Rust only: what each PIN pins, `ask PinWithoutForm` and `ask PinMatchesNothing`, the
call `pins` and the hover in the source editor, and `pin_on` and `pin_off` on the plane. The
hover stands on the plane too, by `91f53d5`, and in VS Code, by `22c2c53` (2026-12-25): `glyph
--lsp` is the language server, over `glyph-json` and no crate, and the extension starts it. The
`id`, the limit and the `ref` on the `<pin>` are built as `52e1ea6` (2026-12-26, PY-1 a, PY-2 a
and PY-3 a of [`INTAKE-PIN-SELECTOR.md`](../INTAKE-PIN-SELECTOR.md), §10). It is bundled once he
confirms the draft.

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
digit with each Order that moves the rest, the first spans Order among them (VER-1 b).
`ORD-0007` moves the `release` digit besides the frontend one: it gives any command an `id`
and writes `ref` on `<pin>` (PS-1 c, PX-2 a), so the emitted changes form and the grammar
gains a construct (VER-2 a, 2026-12-10). The `release` digit moves only on such a change, and
never for the interface. In the order of the queue, from 4.7.10.09:

| closes | moves | lands on |
|---|---|---|
| `ORD-0001` | `minor` | 4.7.10.10 |
| `ORD-0002` | frontend | 4.8.10.10 |
| `ORD-0003` | frontend | 4.9.10.10 |
| `ORD-0004` | `minor` | 4.9.10.11 |
| `ORD-0005` | frontend | 4.10.10.11 |
| `EMS-003/ORD-0006` | frontend | 4.11.10.11 |
| `ORD-0006` | frontend | 4.12.10.11 |
| `ORD-0007` | `release` and frontend | 5.13.10.11 |
| `ORD-0008` | `minor` | 5.13.10.12 |
| `ORD-0009` | `minor` | 5.13.10.13 |

The batch closes at 5.13.10.13 whatever the order: one Order moves the `release` digit, six
the frontend digit and four the `minor`. An Order that closes out of this order takes the next number of its digit
when it closes, and the rows below it shift.

## Closed Orders

None.
