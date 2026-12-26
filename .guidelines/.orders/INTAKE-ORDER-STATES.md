# Intake — several open Orders, and the three categories

> **Not an order.** Two rules the Regent set on 2026-11-22
> ([`.decisions/`](../.decisions/README.md)), measured against the working tree of that day,
> engine 4.7.10.09, so the session can propose how they are kept. It closes in numbered
> questions with measured options.

## 1. The two rules

**Several open Orders.** *"the convention rule of only one ORD open at a time must be
revisited. a better strategy is to work on how many ORDs are possible as long as no blocking
questions are met."*

**Three categories.** *"the NEM's and EMS's Orders must be separated in 3 categories for
better adoption of sudden changes ("open" -> ORD is open and being worked on; "closed" -> the
ORD is treated as finished and won't be worked on; "rework" -> this ORD is in the queue as a
correction to an already closed Order; the same categories apply to Emissions)."*

The `-Repair-` menu the Regent drew the same day moves an EMS or a loose ORD among them,
`∙ Move to category` ([`.ux/explorer/`](../.ux/explorer/README.md)).

## 2. What is there today

| | |
|---|---|
| Orders | 61: `EMS-001` 14, `EMS-002` 40, `EMS-003` 5 at its top and 1 in `queued/`, and the flat `ORD-0011` in `parked/` |
| where "open" lives | the section *A Ordem aberta* of each series register; empty in all three |
| where "closed" lives | the table *Ordens fechadas* of each register, and the `--track` of each spec |
| two states no rule names | `queued/` — emitted, waiting for its turn (`EMS-003/ORD-0006`, waiting for steps 2, 3 and 11 of the trail); `parked/` — set aside (`ORD-0011`, the restructure, its work done by `EMS-002/ORD-0034`) |
| rework | none by that name; a correction to a closed Order has been a new Order — `EMS-002/ORD-0035` fixed what `EMS-003/ORD-0001` set aside — or a new version of a queued one, `EMS-003/ORD-0006` version 3 |
| Emissions | `EMS-001` closed on 2026-11-07; `EMS-002` and `EMS-003` open; the state is written in each register and in the shortcuts index, nowhere a program reads it |
| the one-open rule, stated | [`.constraints/`](../.constraints/README.md), [`.orders/README.md`](README.md), [`GLOSSARY.md`](../.sources/GLOSSARY.md) §8 (**ORD**), `CLAUDE.md`, the shortcuts index, the `.plan` and the spec of `EMS-003`; no program enforces it |
| the count of a series | `--bundle`, in both engines, numbers a series from the `ORD-####/` at its top only. **A defect today:** with `queued/ORD-0002` beside `ORD-0001`, it writes a second `ORD-0002`, seen on 2026-11-22 in a scratch folder; `EMS-003`'s next bundle would write a second `ORD-0006` |
| what a folder per category would move | 672 mentions of a path `EMS-00#/ORD-####` in 76 files, generated copies and the index cache left out; the acts among them stay as emitted, and the path index keeps an old path as an alias, as `EMS-002/ORD-0034` left the moved sources |

## 3. Several open Orders — what the old rule also did

The constraint reads *"an open order is immutable save by version, and two concurrent orders
are forbidden — which is why new material becomes an intake"*. It did three things: it kept
an open Order fixed, it sent what arrived meanwhile to an intake, and it kept two Orders off
the same files.

**OR-1. What the new rule keeps.**
- a. an open Order stays immutable save by version, and what arrives while it is open is still an intake; only the count of open Orders goes, bounded by the blocking questions
- b. the count goes and so does the intake rule: what arrives may enter an open Order that has not started

**OR-2. Two open Orders on the same files.**
- a. allowed: each Order is its own commit in the cycle, and the second rebuilds on the first
- b. refused: an Order declares the paths it writes, the traffic's write half of the `EMS.json`, and two open Orders may not share one

**OR-3. A blocking question.** The rule holds Orders open "as long as no blocking questions
are met".
- a. a question only the Regent can answer that changes what the Order builds; an Order behind one stays out of *open* until it is answered
- b. any open question named in the Order's intake

## 4. The three categories

**ST-1. How an Order's category is kept.**
- a. a folder per category inside the series and inside `NEM/`: `open/`, `rework/`, and the closed Orders where they are, at the top; closing an Order moves it up, as `EMS-003/ORD-0005` moved up from `queued/` on 2026-11-21; no closed Order and no mention moves
- b. a folder for each of the three, the closed Orders moved into `closed/`: 59 bundles and the mentions of §2
- c. no folder: the category is written in the series register and the spec, which a program would then parse

**ST-2. What `queued/` and `parked/` become.**
- a. `queued/` is *open* — emitted, in the queue, its blocker named in the register — and `parked/` is *closed*, set aside and not worked on
- b. both stay, as two states beside the three
- c. `queued/` is *rework* when it corrects a closed Order and *open* otherwise; `parked/` stays

**ST-3. What makes an Order rework.**
- a. where it is bundled, `rework/`, and `glyph --check` refuses a rework Order whose claim does not replace a closed Order of its series — `override`, `instead-of` or `deprecated`, CO-4 of [`INTAKE-ORDER-COHERENCE.md`](INTAKE-ORDER-COHERENCE.md) §13
- b. its claim alone: an Order that replaces a closed Order is rework wherever it lies

**ST-4. An Emission's category.**
- a. a field of its `EMS.json`, `state`, one of the three, required by `ems-schema.json`; no series folder moves, and `glyph --check` reads it
- b. a folder per category under `.orders/`: every path of §2 moves
- c. the register and the shortcuts index, as today

**ST-5. The count of a series.**
- a. both engines number a series from every category it holds, `queued/` included while it exists, which ends the defect of §2; the JS first, the oracle holding the Rust to it
- b. the Rust only, as bundling into a series moves to the Rust binary (CO-2), the JS left with the defect until it leaves

**The session's recommendation:** OR-1 a, OR-2 a, OR-3 a, ST-1 a, ST-2 a, ST-3 a, ST-4 a, ST-5 a.
- **OR-1 a** drops only what the Regent named, the count.
- **OR-2 a** is what the cycle's commits already do: one commit per Order, each green.
- **OR-3 a** makes "blocking" a fact the Regent's answer settles, not a judgement.
- **ST-1 a** moves nothing that exists and grows the one precedent the series has, `queued/`.
- **ST-2 a** fits what is there into the three without a fourth.
- **ST-3 a** gives rework a place and holds the place to the claim, so neither is the only source.
- **ST-4 a** puts the state where the check already reads a series, and moves no path.
- **ST-5 a** fixes a defect both engines carry today, while the JS still bundles.

## 5. The answers — 2026-12-09

In [`.decisions/`](../.decisions/README.md), round of 2026-12-09.

| | answer | what it builds |
|---|---|---|
| OR-1 | b | the count goes and so does the intake rule: what arrives may enter an open Order that has not started; a started Order is immutable save by version |
| OR-2 | a | two open Orders may write one file, each its own commit, the second rebuilding on the first, once it is validated that neither rewrites a block the other writes; where one does, each takes a new version, or one fresh Order carries the instructions of both |
| OR-3 | a | a question only the Regent can answer that changes what the Order builds, **or an open question of the Order's intake**, keeps the Order out of *open* |
| ST-1 | a | `open/` and `rework/` inside the series and inside `NEM/`; the closed Orders where they are; closing moves an Order up |
| ST-2 | a | `queued/` is *open*; `parked/` becomes *on-hold*, a fourth category, set aside and not worked on, neither open nor closed |
| ST-3 | a | `rework/`, held to its claim by `glyph --check` |
| ST-4 | clarify | asked again in §6 |
| ST-5 | the Rust | the count is fixed in the Rust only: *"features must now enter Rust engine for full"*; the JS keeps the defect until it leaves |

**The name *on-hold*, against the conventions.** The terms of the system are English, in
en-EU ([`.constraints/`](../.constraints/README.md), *Da escrita*), and the paths are lowercase
with hyphens — `ems-schema.json`, `glyph-markup`, `queued/`. *On-hold* is both: the folder is
`on-hold/`, the word in a register and in a field is `on-hold`, and the categories are four:
open, on-hold, rework and closed. In the interface, which is pt-BR, the label is the
interface's to translate; the value it reads stays `on-hold`.

## 6. ST-4 asked again — 2026-12-09

**What it asks.** An Emission — a whole series, `EMS-001`, `EMS-002` — has a category too:
`EMS-001` is closed, `EMS-002` and `EMS-003` are open. Today that is written only in prose,
in each series register and in the shortcuts index, where no program reads it. The question
is where a program reads it from.

- **a. A field in the series' `EMS.json`:** `"state": "open"`, one of the four categories,
  required by `ems-schema.json`. No folder moves; `glyph --check` reads the field and refuses a
  value outside the four, and the Explorer shows it beside the title. Cost: the schema gains a
  field, and the three `EMS.json` gain a line each.
- **b. A folder per category under `.orders/`:** `.orders/open/EMS-002/`,
  `.orders/closed/EMS-001/`. Closing a series moves its folder, and with it every link to it:
  945 mentions of a path `EMS-00#/` in 542 files today, generated copies and the path index
  left out.
- **c. As today:** prose in the register and the index, read by people only; `glyph --check`
  and the Explorer cannot tell an open series from a closed one.

**The session's recommendation:** a. It is ST-1 a's rule for an Order — the state where a
program already reads, nothing moved — applied to the Emission, whose folder is linked
hundreds of times.

## 7. The answer to §6 — 2026-12-10

In [`.decisions/`](../.decisions/README.md), round of 2026-12-10: **ST-4 a**. An Emission's
category is a field of its `EMS.json`, `"state"`, one of the four, required by
`ems-schema.json`; `glyph --check` refuses a value outside the four, and the Explorer shows it
beside the title. No folder moves.

## 8. What is built — 2026-12-24

What the `-Repair-` menu reads, committed as `96e6ea5`, the Rust only (ST-5).

| answer | what stands |
|---|---|
| ST-1 a, ST-2 a | `open/`, `on-hold/`, `rework/` and `queued/`, read as open, belong to the series or the `NEM/` above them, for `--bundle`, `--check`, `--repair` and `GET /orders`; `--bundle` makes the folder with its first Order |
| ST-4 a | `state` is required in every `EMS.json`; `--check` refuses a value outside the four, and `--repair --apply EMS-### --to <category>` writes it. `EMS-001` is closed, and the other three open |
| ST-5 | the number counts every category |
| *Move to category* | offered for a misplaced EMS, its `state`, and for a loose Order, a folder of `NEM/` |

ST-3, a rework Order held to its claim, and `parked/` becoming `on-hold/` wait for the batch to
close ([`INTAKE-FRONTEND.md`](INTAKE-FRONTEND.md) §2).

**ST-6. Where `--bundle` into a series lands.** `--out EMS-004` writes at the top of the series,
where ST-1 a keeps the closed Orders: `EMS-004/ORD-0001` is open and lies there.
- a. into `open/`, and closing an Order moves it up; `EMS-004/ORD-0001` moves into `open/` until it closes
- b. at the top, as today, and into a category only when `--out` names its folder

**The session's recommendation:** a. The folder then says the category for every Order, as
ST-1 a means it to.

**Answered on 2026-12-26:** a. `--bundle` into a series, the move of a repair into one and the
route of the app land in its `open/`, the Rust only; `EMS-004/ORD-0001` stands there until it closes.
