# EMS-004 — the Explorer

The series that finishes the frontend, whole, before any new feature is wired (the Regent,
2026-11-24), as a series of its own (FE-2 b, 2026-12-09). The spec is
[`EMS-004.pgml`](EMS-004.pgml), the measured batch is
[`INTAKE-FRONTEND.md`](../INTAKE-FRONTEND.md) §2 and its answers §5. Each ORD is a folder
`ORD-####/` holding the bundle `--bundle` writes, and the count is this series' own.

The series' configuration is [`EMS.json`](EMS.json), drafted by the session on 2026-12-09
with the interface's conventions the Regent answered the same day (SC-1, SC-3, SC-4): it
waits for the Regent to read it, and `--bundle` carries it into every Order bundled here.

## The open Orders

No Order of the series is open. The nine are closed, the seven bundled on 2026-12-29 together, on the Regent's word of
2026-12-30, *"ratify it all"*, at 5.13.10.13. Each is bundled from its source in [`drafts/`](drafts/), with one `ask`, the
`UnboundReference` of its `[ref'EMS']`. An Order is held to the
engine it was bundled with, and the `engine` of the `EMS.json` moves with each close (VER-3 a).

## How each was built

[`ORD-0002`](ORD-0002/ORD-0002.xml), the page by the relay only, is built ahead of its
bundle (2026-12-23) by PG-1 c of 2026-12-17: both protocols answer `ck`, the digest the page
names what it merged by; `glyph-transport.js` builds the `GlyphCore` the interface reads from
the relay, the engine's tables and `esc`, `xesc` and `walk` on the page's side; the JS engine
and its data leave `PAGE` in `app.rs`, and the page opened from disk says it needs the app.
`rust/crates/glyph-cli/tests/app.rs` holds that the served page answers no file of the JS
engine, seen failing before the code. The targets of *destino* are the interface's own data, and
the page loads them from `glyph-targets.js`, generated from `targets.json`.

[`ORD-0003`](ORD-0003/ORD-0003.xml), the window, is built ahead of its bundle (2026-12-22):
`glyph-shell` stands in [`shell/`](../../../shell/Cargo.toml), a workspace of its own on
`tauri =2.13.1` with its `Cargo.lock`, builds into `rust/target` beside `glyph`, opens one
native window on the engine's `127.0.0.1` page and refuses any other address. `glyph --serve`
opens it ahead of Edge and stops when it ends; `--install` copies it beside the installed
copy, and `--uninstall` takes it back. Its tree, 212 crates at depth 17 on Windows, grades
`fix`, and the ADR admits it ([`INTAKE-EXPLORER.md`](../INTAKE-EXPLORER.md) §3.1). The Regent
ran it on his machine: *"i tested Glyph and it ran alright"* (2026-12-30). The moulds saved in the Edge
window stay in Edge's profile, the shell keeps its own storage, and a profile file carries them over (SH-1 a).

The spec and the `EMS.json` are drafts of 2026-12-09.

[`ORD-0008`](ORD-0008/ORD-0008.xml), the first spans Order, the Rust only (EX-1 b), is built
ahead of the confirmation of its draft and committed as `52bb7ea` (on the Regent's word of
2026-12-17, *"proceed what you might code until blocking questions"*): the 22 codes of T and
N carry `at` in the Rust — the token for T, the node for N, the literal for an unbound
reference, from the `[off]` to the end for an `[off]` left open, and the call for what an
expanded body raises (D3 a). The testkit names the spans as a known difference, so the oracle
holds every other byte. `rust/crates/glyph-parse/tests/spans.rs`, one probe a code (22 of 22)
and a body pointing at its call, was seen failing before the code, and the parse oracle holds
every diagnostic of T and N over its 485 runs to a span inside the source (538 of them). It closes on the `minor` digit.

[`ORD-0009`](ORD-0009/ORD-0009.xml), the second spans Order, the Rust only (EX-1 b), is drafted
and built ahead of the confirmation of its draft, committed as `d29c22e` (2026-12-23, on the
same word): the rules, the templates, a logic block and the document carry `at` — the second of
two nodes (D2 a), the call the author wrote at any depth of its expansion (D3 a), the line of
the block, and the culprit of the document (D4 a). What the answers leave to the Order, the
draft states: a name used and never defined points at the first line that reads it, and `;`
closing many commands at the outermost one left open. A diagnostic a body raised points at the
call whatever its code, the five codes the JS spans included. `spans.rs` holds a probe for every
code of the four groups, seen failing before the code, and the parse oracle holds all 818
diagnostics of its 485 runs, in both languages, to a span inside the source. It closes on the `minor` digit, after `ORD-0008`.

[`ORD-0005`](ORD-0005/ORD-0005.xml), the EMS surface, is drafted, and the part no question blocks
is built ahead of its bundle and committed as `0401ebf` (2026-12-23, on the same word): the card
*Orders* shows the series by title and category, loads an Order or a spec, starts an Order from the
conventions of its series, emits it, and offers *Move to*, *Add to EMS*, *Move to category* and *Remove* under
`-Repair-`, each shown before it is confirmed. `GET /orders` answers the NEM and the repair queue
for it. The categories it reads are committed as `96e6ea5`
([`INTAKE-ORDER-STATES.md`](../INTAKE-ORDER-STATES.md) §8). The answers of 2026-12-26 to [`INTAKE-EMS-SURFACE.md`](../INTAKE-EMS-SURFACE.md) §3
are built too: a new Order lands in `open/`, as `dee3982` (ST-6 a), and a series is started, an
Order saved, the folder named once and the drafts kept, as `ad38352` (EM-1 a, EM-2 c, EM-3 a,
EM-4 b). 

[`ORD-0006`](ORD-0006/ORD-0006.xml), the screens' points, is drafted, and is built ahead of its
bundle and of `ORD-0005`, committed as `ed445e6` (2026-12-24, on the same word): the dark theme
in the palette of the conventions, held by `SF-09`, and the `def` of each command whole in the
vocabulary and on the hover, by the call `defs`, the Rust only. SC-1 a and SC-2 a ask no new
code. The page has one theme, as `be4c22b` (2026-12-26, SC-5 a of [`INTAKE-FRONTEND.md`](../INTAKE-FRONTEND.md) §8).
The content of the cards is placed on the Regent's word of 2026-12-30: in a header the title and its count at
the left, the actions at the right and the mark of the fold in its corner; names, badges and descriptions in columns;
one margin of 13 px in every card.

The plane is read left to right, then top to bottom, on the Regent's word of the same day: what a frame holds runs
along a line and goes on to the next, and what a command holds opens to its right (`PL-13`). `←` and `→` walk the
plane in that order, and `↑` and `↓` go to the nearest node of the line above or below.

The app has a navigation bar, a menu panel and one section on the screen at a time, on the same word (`NV-01` to
`NV-03`): *Trabalho* holds *Compor*, *Plano*, *Saída* and *Ordens*; *Biblioteca* holds *Templates*, *Moulds*,
*Pacotes* and *Comandos*; *Perfil* holds *Perfis*. A card names its sections in `data-in`, and the source card stands in
three of them ([`glyph-nav.js`](../../../scripts/glyph-nav.js)). A profile has its own keys in the browser's storage, the
first one the keys the app always wrote, and travels as a `.glyph-profile.json`, read whole or refused by name
([`glyph-profile.js`](../../../scripts/glyph-profile.js), `PF-01` to `PF-06`); the open work stays in the profile and
comes back with it. A package is kept as source, read from `.xml` by `fromXML` and given to the engine as a template
of its name ([`glyph-packages.js`](../../../scripts/glyph-packages.js), `PG-01` to `PG-03`). The profile file is how
the moulds of the Edge window reach the shell's (SH-1 a).

[`ORD-0007`](ORD-0007/ORD-0007.xml), the PIN selector, is drafted, and the part no question blocks
is built ahead of its bundle and of `ORD-0005`, committed as `8e5ac51` (2026-12-24, on the same
word), the Rust only: what each PIN pins, `ask PinWithoutForm` and `ask PinMatchesNothing`, the
call `pins` and the hover in the source editor, and `pin_on` and `pin_off` on the plane. The
hover stands on the plane too, by `91f53d5`, and in VS Code, by `22c2c53` (2026-12-25): `glyph
--lsp` is the language server, over `glyph-json` and no crate, and the extension starts it. The
`id`, the limit and the `ref` on the `<pin>` are built as `52e1ea6` (2026-12-26, PY-1 a, PY-2 a
and PY-3 a of [`INTAKE-PIN-SELECTOR.md`](../INTAKE-PIN-SELECTOR.md), §10). 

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

[`EMS-003/ORD-0006`](../EMS-003/ORD-0006/ORD-0006.xml), F7, stays in `EMS-003` and
closed with this batch.

## The version, computed at once

The frontend digit moves with each Order that moves the interface (FE-4 b), and the `minor`
digit with each Order that moves the rest, the first spans Order among them (VER-1 b).
`ORD-0007` moves the `release` digit besides the frontend one: it gives any command an `id`
and writes `ref` on `<pin>` (PS-1 c, PX-2 a), so the emitted changes form and the grammar
gains a construct (VER-2 a, 2026-12-10). The `release` digit moves only on such a change, and
never for the interface. In the order of the table, from 4.7.10.09; the last eight closed together on 2026-12-30, and the
number moved once for them, to 5.13.10.13:

| closes | moves | lands on |
|---|---|---|
| `ORD-0001` | `minor` | 4.7.10.10 |
| `ORD-0004` | `minor` | 4.7.10.11 |
| `ORD-0002` | frontend | 4.8.10.11 |
| `ORD-0003` | frontend | 4.9.10.11 |
| `ORD-0005` | frontend | 4.10.10.11 |
| `EMS-003/ORD-0006` | frontend | 4.11.10.11 |
| `ORD-0006` | frontend | 4.12.10.11 |
| `ORD-0007` | `release` and frontend | 5.13.10.11 |
| `ORD-0008` | `minor` | 5.13.10.12 |
| `ORD-0009` | `minor` | 5.13.10.13 |

The batch closed at 5.13.10.13: one Order moves the `release` digit, six
the frontend digit and four the `minor`.

## Closed Orders

| ORD | what it delivered | commit | digest |
|---|---|---|---|
| [`ORD-0001`](ORD-0001/ORD-0001.xml) | the way back through the relay, by the draft the Regent confirmed on 2026-12-10, built on 2026-12-11 and ratified by him the same day: both protocols answer `fromAST`, `protocol.json` records 8 119 requests, 232 of them `fromAST`, seen failing in the Rust before the code, and the transport swaps `toAST` and `fromAST`, so an edit on the plane behind the relay calls nothing of the JS core (`RL-23`, `RL-24`). Closed on 2026-12-29 at 4.7.10.10, by VER-3 a | `37bd4fb` | none: only the `engine` attribute moves |
| [`ORD-0004`](ORD-0004/ORD-0004.xml) | the series on the served origin, by the draft the Regent confirmed on 2026-12-10, built and ratified by him on 2026-12-11 with its two proposals: `glyph --serve --orders <folder>` answers `/orders`, the reads and the three runs, each run what the command line answers, and a path outside the folder is refused as `OutsideFolder` (`rust/crates/glyph-cli/tests/series.rs`, 5 of 5 seen failing before the code). Closed on 2026-12-29 at 4.7.10.11 | `199215e` | none: only the `engine` attribute moves |
| [`ORD-0002`](ORD-0002/ORD-0002.xml) | the page by the relay only: the JS engine and its data leave `PAGE`, and `glyph-transport.js` builds the `GlyphCore` the interface reads. Closed on 2026-12-30 at 5.13.10.13, ratified by the Regent on 2026-12-30, *"ratify it all"* | in the binary since 2026-12-23 | none: only the `engine` attribute moves |
| [`ORD-0003`](ORD-0003/ORD-0003.xml) | the window: `glyph-shell` on `tauri =2.13.1`, a workspace of its own, opened ahead of Edge by `glyph --serve`, run by the Regent on his machine. Closed on 2026-12-30 at 5.13.10.13, ratified by the Regent on 2026-12-30, *"ratify it all"* | 2026-12-22 | none: only the `engine` attribute moves |
| [`ORD-0005`](ORD-0005/ORD-0005.xml) | the EMS surface: the series by title and category, load, start, emit, save and draft, and the `-Repair-` menu. Closed on 2026-12-30 at 5.13.10.13, ratified by the Regent on 2026-12-30, *"ratify it all"* | `0401ebf`, `dee3982`, `ad38352` | none: only the `engine` attribute moves |
| [`ORD-0006`](ORD-0006/ORD-0006.xml) | the screens' points: the one theme in the palette of the conventions and the `def` of each command; the cards placed, the bar, the menu, the sections, the profiles and the packages of 2026-12-30. Closed on 2026-12-30 at 5.13.10.13, ratified by the Regent on 2026-12-30, *"ratify it all"* | `ed445e6`, `be4c22b`, `a617c13`, `7edf247`, `f302e34` | none: only the `engine` attribute moves |
| [`ORD-0007`](ORD-0007/ORD-0007.xml) | the PIN selector: what each PIN pins, its two asks, its hover on the source, the plane and VS Code, and the `id`, the limit and the `ref` on the `<pin>`. Closed on 2026-12-30 at 5.13.10.13, ratified by the Regent on 2026-12-30, *"ratify it all"* | `8e5ac51`, `91f53d5`, `22c2c53`, `52e1ea6` | none beyond what `52e1ea6` moved; the close moves the `engine` attribute |
| [`ORD-0008`](ORD-0008/ORD-0008.xml) | a span on every diagnostic of T and N, in the Rust. Closed on 2026-12-30 at 5.13.10.13, ratified by the Regent on 2026-12-30, *"ratify it all"* | `52bb7ea` | none: only the `engine` attribute moves |
| [`ORD-0009`](ORD-0009/ORD-0009.xml) | a span on every diagnostic of R, P, L and D, in the Rust. Closed on 2026-12-30 at 5.13.10.13, ratified by the Regent on 2026-12-30, *"ratify it all"* | `d29c22e` | none: only the `engine` attribute moves |
