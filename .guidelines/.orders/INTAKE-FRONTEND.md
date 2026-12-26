# Intake — the frontend, finished as one batch before any new feature

> **Not an order.** The Regent's word of 2026-11-24 ([`.decisions/`](../.decisions/README.md)):
> *"finish the frontend utterly before wiring new features."* The finish line is the final
> Explorer, the EMS surface in the installed app plus the page out of the JS (the Regent,
> 2026-11-11; [`INTAKE-EXPLORER.md`](INTAKE-EXPLORER.md)). This file measures what the frontend
> lacks against it, proposes the batch that finishes it, and says whether that batch can be
> born now. It closes in numbered questions with measured options. Measured at `9517ccb`,
> engine 4.7.10.09.

## 1. The frontend today

| | |
|---|---|
| the page | 28 paths compiled into the binary (`rust/crates/glyph-cli/src/app.rs`, `PAGE`): the JS engine — `glyph-parser.js`, the 13 modules of `scripts/core/` and `glyph-data.js` — in 6,311 lines; the interface — `glyph-ui.js`, `glyph-plane.js`, `glyph-edit.js`, `glyph-graph.js`, `glyph-moulds.js`, `glyph-transport.js`, `glyph-zip.js` and `glyph-icons.js` — in 3,584; the HTML and the CSS in 597; and the three stores |
| its panels | the mould, the source, the samples, the template and mould libraries, the commands, find, the target, the output, the plane, the gaps and the status bar; the plane draws a package and edits it by its links (`EMS-003/ORD-0004` and `ORD-0005`) |
| the served origin | `glyph --serve` answers `GET` for the page's files and `POST /engine`, and nothing else: no route reads or writes `.orders/`, so nothing on the page can list, load or emit a series |
| the relay | the Rust protocol (`glyph-protocol`) answers 13 calls: `classify`, `elName`, `expandExpr`, `freeVars`, `fromXML`, `parse`, `parseLogic`, `suggest`, `tables`, `toAST`, `toHGML`, `toXML` and `tokenize`. `fromAST`, the way back by which the editor writes the source (`scripts/glyph-edit.js:341`), is not among them, so behind `?engine=relay` an edit on the plane still runs on the page's JS core |
| the window | `msedge --app` on a profile of its own (`EMS-001/ORD-0014`). The shell, `glyph-shell` on `tauri`, is signed in the ADR of [`INTAKE-EXPLORER.md`](INTAKE-EXPLORER.md) §3 and not built; M22 of the [`ladder.toml`](../.plan/ladder.toml) is `open` |
| the screens | the Regent's eight frames of 2026-11-12, design input with five open points of their own ([`.ux/explorer/`](../.ux/explorer/README.md)) |
| the `-Repair-` menu | drawn by the Regent on 2026-11-22 (RP-4 b). `glyph --repair` is built for the Harness (`EMS-002/ORD-0042`) and the menu is not; *Move to category* waits for ST-1 to ST-5, and *Add to EMS* for RQ-2 |
| the path warning | the surface and the plane warn when a path stops resolving ([`INTAKE-PIN-TRAFFIC.md`](INTAKE-PIN-TRAFFIC.md) §3). The paths are the traffic of `EMS.json`, step 8 of the trail, not built |
| queued | `EMS-003/ORD-0006`, the plane inside the Explorer, version 3, waiting for step 11 |

## 2. The batch proposed

One row per Order. None moves an engine byte; F2 adds a call to the protocol, held by the
oracle.

| # | the Order | depends on | what it writes |
|---|---|---|---|
| F1 | **the window**: `glyph-shell`, a binary in a workspace of its own outside `rust/`, on `tauri` at an exact version with its `Cargo.lock` committed and its tree measured by O7 beside the ADR; it opens a native window on the page the engine serves and stops the engine with its last window, in place of `msedge --app` | — | the shell's workspace; the launcher in `app.rs` |
| F2 | **the way back through the relay**: `fromAST` enters `glyph-protocol`, held by the oracle against the JS over the corpus, and `glyph-transport.js` swaps it with the other calls | — | `glyph-protocol`, `glyph-transport.js` |
| F3 | **the page by the relay only**, S4 a of 2026-11-21: the JS engine and its data leave `PAGE`, and the page opened from disk says it needs the app | F2 | `app.rs`, `glyph-engine-alias.html`, `glyph-ui.js` |
| F4 | **the series on the served origin**: routes that list the series by title and the loose Orders, read a series — its `EMS.json`, register and spec — and an Order, and run `--bundle`, `--check` and `--repair` over the folder the app opened, each answering what the command line answers for the same input | — | `app.rs` and the command line it calls |
| F5 | **the EMS surface**, step 11: start, load, edit and emit an EMS or an ORD, a series shown by its title, the NEM, and the `-Repair-` menu with *Destination…*, *Move to…* and *Remove*; the bundle it emits is the bundle the command line writes for the same source | F3, F4 | `glyph-ui.js`, the HTML and the CSS |
| F6 | **the screens' points**, as SC-1 to SC-4 below are answered | F5 | the interface |
| F7 | **`EMS-003/ORD-0006`** opens, moved up from `queued/`, and is emitted again as a new version first if F5 changed what it says | F5 | as its source says |

**At the cut, for FE-1:** step 7 of the trail, the PIN selector by the labels of the
`[part]` and its tooltip, an interface over what steps 5 and 6 built, whose intake is still
to write; `DIAG-SPANS`, a span on every diagnostic so the editor underlines where the
problem is, behind VER-1 ([`INTAKE-DIAG-SPANS.md`](INTAKE-DIAG-SPANS.md) §6); and step 8, the
traffic, without which the path warning of the surface and of the plane has nothing to read.

**Outside the batch, waiting for it to close:** steps 9, 10 and 13 of the trail,
`STORES-UPDATE`, `PLAN-1`, `PLAN-2`, `EFF-8`, and the categories of
[`INTAKE-ORDER-STATES.md`](INTAKE-ORDER-STATES.md) beyond what the menu of F5 reads. The VS
Code extension waits for the Explorer by the word of 2026-11-11, so it reopens when this
batch closes.

## 3. Whether a batch can be born here

It can, once the questions of §4 are answered. The rule of 2026-11-22 lets several Orders be
open while none waits on a blocking question; what F1 to F7 read is built, steps 1 to 6 of
the trail, or asked below; and a batch already has a version rule, which FE-4 applies. Two
things stand before the first bundle, and neither is this file's to settle:

1. **OR-1 to OR-3** ([`INTAKE-ORDER-STATES.md`](INTAKE-ORDER-STATES.md) §3). F3 and F5 both
   write `glyph-ui.js`, and F1, F3 and F4 all write `app.rs`: OR-2 says whether two open
   Orders may share a file, and OR-3 whether an Order behind an unanswered question of this
   file stays out of *open*.
2. **The installed `glyph` is 4.7.10.08**, against the engine's 4.7.10.09, so the plugin
   refuses a bundle into a series by name (`EMS-002/ORD-0041`) until `glyph --install` runs
   from this build.

ST-5, the count of a series, stands only for a bundle into `EMS-003`, where it would write a
second `ORD-0006`; F7 opens that Order by moving it, and no other Order of the batch is
bundled there.

## 4. The questions

**FE-1. The cut.**
- a. F1 to F7
- b. F1 to F7, the PIN selector of step 7, and `DIAG-SPANS` once VER-1 is answered
- c. b, and step 8, so the path warning is on the surface and on the plane when the batch closes

**FE-2. Where the batch lives.**
- a. `EMS-002`, on its trail: steps 11 and 12 are already there, and F1, F2 and F4 join them
- b. a new series, `EMS-004`, *The Explorer*, with an `EMS.json` of its own for the
  interface's conventions; `ORD-0006` stays in `EMS-003`

**FE-3. The order.**
- a. F2 and F3 first, with F1 beside them, so every later Order builds on the page as it
  stays and none writes against a JS core that is about to leave
- b. F4 and F5 first, the surface the Regent sees soonest, and F2 and F3 after them

**FE-4. When the frontend digit moves.** The batch moves the interface, the frontend digit of
`release.frontend.rules.minor` ([`.changelog/`](../.changelog/README.md)), and F2 the minor.
- a. once, when the batch closes, each digit by the largest change it holds, as the rule of
  2026-10-25 does for a batch that moves the emitted; VER-1 asks the same of the minor digit,
  and one answer may hold both
- b. with each Order that moves it

**SC-1 to SC-4. The screens' open points**, the first, second, third and fifth of
[`.ux/explorer/`](../.ux/explorer/README.md); the fourth, two frames with no fill, is the
export's and asks nothing.
- **SC-1. The mould *Review*.** a. the screens follow the engine's moulds, *flow*, *decision*,
  *loop* and *fix*, whose third phase is *Path*; b. *Review* enters `glyph-moulds.js` with
  *Target*, *Start* and *Process*
- **SC-2. Where a saved relationship lives.** a. in the source, as the operator its connector
  writes: an edit on the plane is an edit of the tree (V1 a) and each connector writes its
  operator (V2 a), so screen 8 shows the source changed; b. the `relates[]` of the coherence;
  c. the `EMS.json`
- **SC-3. REV's description.** a. the page shows the engine's `def` whole; b. the `def` gains
  a short form, and the page shows it
- **SC-4. The palette.** a. the palette the conventions ask for, black with cyan, purple,
  dark-green and light-blue text and nothing greyish, and the screens' greys go; b. the
  screens' palette, with the conventions amended for the Explorer

**The session's recommendation:** FE-1 c, FE-2 a, FE-3 a, FE-4 a, SC-1 a, SC-2 a, SC-3 a,
SC-4 a.
- **FE-1 c** is the frontend whole: the surface warns of a path that stopped resolving, and
  without step 8 that warning has nothing to read; the PIN selector and the underline are
  interface over what the engine has, or has once VER-1 is answered.
- **FE-2 a** adds no series: the trail already orders steps 11 and 12.
- **FE-3 a** writes the surface once, on the page as it stays.
- **FE-4 a** moves the number once for one batch, as it moved for the last one.
- **SC-1 a** wires no new mould, which would be a feature; **SC-2 a** is what V1 and V2 already
  sign; **SC-3 a** keeps the engine the oracle for every value the screens display; **SC-4 a**
  keeps the conventions as they stand.

## 5. The answers — 2026-12-09

In [`.decisions/`](../.decisions/README.md), round of 2026-12-09.

| | answer | what it builds |
|---|---|---|
| FE-1 | b | F1 to F7, the PIN selector of step 7, and `DIAG-SPANS`; step 8, the traffic, stays outside, and the path warning of F5 waits for it |
| FE-2 | b | a series of its own, `EMS-004`, *The Explorer*, with an `EMS.json` for the interface's conventions; `ORD-0006` stays in `EMS-003` |
| FE-3 | a | F2 and F3 first, F1 beside them |
| FE-4 | b | the frontend digit moves with each Order that moves it; the version each Order lands on is computed once, when the series is opened |
| SC-1 | a | the screens follow the engine's moulds; no *Review* mould |
| SC-2 | — | answered on 2026-12-10, §7 |
| SC-3 | a | the page shows the engine's `def` of REV whole |
| SC-4 | a | the conventions' palette; the screens' greys go |

What stands before each Order, by OR-3 a of the same round — a question only the Regent can
answer, or an open question of its intake, keeps an Order out of *open*:

| # | stands on |
|---|---|
| F1, F2, F4 | nothing |
| F3 | F2 |
| F5 | F3 and F4 |
| F6 | F5, and SC-2 |
| F7 | F5 |
| step 7, the PIN selector | the questions of its intake, PS-1 to PS-9 of [`INTAKE-PIN-SELECTOR.md`](INTAKE-PIN-SELECTOR.md) §4 |
| `DIAG-SPANS` | nothing: VER-1 is b, the `minor` digit moves with its first Order |

The installed `glyph` on the Regent's machine is 4.7.10.08 and the plugin refuses a bundle
into a series by name until `glyph --install` runs from this build; a session that builds
`glyph` from this tree bundles through that binary.

## 6. What the draft of `EMS-004` asks — 2026-12-09

The series is drafted in [`EMS-004/`](EMS-004/README.md): the spec, the `EMS.json` with the
interface's conventions, the queue and the version computed at once. No Order is bundled.
Two points the answers of the day leave:

**EX-1. The engines of the spans.** D5 of 2026-11-21 put both spans Orders in both engines,
*"to walk towards Rust-only in the following versions"*, which moves the 77 `ast` hashes and
the oracle's `parse.json` in the JS too. The round of 2026-12-09 says *"features must now
enter Rust engine for full"* (ST-5) and puts a claim's `note` in the Rust only (CL-2 b).
- a. both engines, as D5 a: the extension, the skill and the plugin still read the JS
- b. the Rust only, named as a known difference in the testkit, as CL-2 b

**EX-2. The second spans Order and the `minor` digit.** VER-1 b moves the digit with the
first of the two.
- a. the second moves it again, as each Order counts its own movement (2026-11-20): the batch
  closes at 4.13.10.13
- b. only the first moves it: the batch closes at 4.13.10.12

**The session's recommendation:** EX-1 b, EX-2 a. EX-1 b is the round's own word for what is
new, and the spans are new; the draft's table computes EX-2 a.

## 7. The answers — 2026-12-10

In [`.decisions/`](../.decisions/README.md), round of 2026-12-10.

| | answer | what it builds |
|---|---|---|
| SC-2 | a | a relationship saved on the plane lives in the source, as the operator its connector writes |
| EX-1 | b | the spans Orders are the Rust's only, named as a known difference in the testkit |
| EX-2 | a | the second spans Order moves the `minor` digit again: the batch closes at 5.13.10.13, with VER-2 a |

## 8. What the screens' points ask — 2026-12-24

SC-3 a and SC-4 a are built, committed as `ed445e6`. SC-4 a names one palette, on black; the page
also has a light theme, taken when the system asks for light: `glyph-engine.css`, `--ink:#f4f1ea`
with `--text:#23212b`, `--text-dim:#4d4959` and `--muted:#6d6879`, which are greyish.

**SC-5. The light theme.**
- a. it goes, and the Explorer is black whatever the system asks
- b. it stays as it is
- c. it stays, with its greys turned to the same four hues, dark enough for a light ground

**The session's recommendation:** a. U1 asks for a black background with no exception, and one
theme is one palette to hold.

**Answered on 2026-12-26:** a. The stylesheet has one theme, held by `SF-09`.
