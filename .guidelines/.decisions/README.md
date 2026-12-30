# Decisões — quem decidiu, e por quê

> Uma decisão sem razão registrada volta a ser discutida. Uma decisão sem autor
> registrado é re-decidida por quem não tinha autoridade.
>
> **Só o Regente decide.** Um agente pode medir, propor e recusar — nunca
> ratificar norma que ele próprio escreveu.

## Formato

| data | decisão | quem | razão |
|---|---|---|---|

---

## 2026-12-30

The Regent's report after testing Glyph. In force.

| decision | reason |
|---|---|
| **The content of each card of the Explorer is placed again** | *"i tested Glyph and it ran alright. the only thing we need to improve is the position of each card content."* |
| **The plane is read left to right, then top to bottom** | *"the visual editor shows a tree with an item above the other, but its better for the Regent to see it sideways, from left to right, then top to bottom, like the ocidental reading convention"* |
| **The Explorer has a navigation bar, a menu panel and one section on the screen at a time, each with its own cards only** | *"we need to make it fit a more common application UI. add a navigation bar, a menu panel [...] each section must have only its related cards instead of showing everything at the start"* |
| **The app keeps profiles, offline, exported and imported as a file** | *"a profile manager (offline use-case, allow import/export)"* |
| **The user imports and exports `<glyph-package>`s of their own, and the engine reads them** | *"a way to import/export custom <glyph-package>s so to feed the engine with final user's own markup"* |
| **The work of the open Orders is ratified, and they close: `EMS-004/ORD-0002`, `ORD-0003` and `ORD-0005` to `ORD-0009`, and `EMS-003/ORD-0006`** | *"arrange the cycle commitment to let it to be pushed by main. i'll push it to update the latest version and ratify it all directly from here"*: his push of `main` carries it |
| **The number moves once for the eight, to 5.13.10.13** | the batch moves the number once when it closes (2026-10-25), and the table of [`EMS-004`](../.orders/EMS-004/README.md) computed it (VER-2 a) |
| **The moulds of the Edge window move by export and import** (SH-1 a) | the profile file carries them, and nothing else is built for it |

## 2026-12-29

The Regent's pick on a card, *"Approve both"*. In force.

| decision | reason |
|---|---|
| **The `engine` of a series' `EMS.json` moves with each Order it closes, and an Order bundled before is held to the engine it was bundled with** (VER-3 a) | a closed Order stays as it was emitted; b. would bundle closed Orders again, and c. would leave the digits FE-4 b moves with each Order still until the series closes |
| **The drafts of `EMS-004/ORD-0002` and `ORD-0005` to `ORD-0009` are confirmed, each to be bundled as drafted** | the work of each is built and its questions are answered |

## 2026-12-26

The Regent's answers to the open questions of the frontend, by one pick on a card, *"Accept all
12"*, the session's recommendations as the card named them. In force.

| decision | reason |
|---|---|
| **A command starts a series, `glyph --new-series "<title>"`, and a route of the app runs it** (EM-1 a) | the page writes nothing the command line would not write ([`INTAKE-EMS-SURFACE.md`](../.orders/INTAKE-EMS-SURFACE.md) §3) |
| **An Order that has not started is written over in place, and a started one is emitted as a new Order that claims the one it replaces** (EM-2 c) | OR-1 b as it stands |
| **The page asks for the folder of Orders once, and the app keeps the last one** (EM-3 a) | the installed app exists to spare a command line |
| **The surface lists the drafts and saves them, by a route that writes a `.pgml` under `drafts/` and nowhere else** (EM-4 b) | a draft is what a session writes first and the Regent reads before an Order is bundled |
| **`--bundle` into a series lands in `open/`, and closing an Order moves it up** (ST-6 a) | the folder says the category of every Order, as ST-1 a means it to ([`INTAKE-ORDER-STATES.md`](../.orders/INTAKE-ORDER-STATES.md) §8) |
| **The Explorer is black whatever the system asks: the light theme goes** (SC-5 a) | one theme is one palette to hold ([`INTAKE-FRONTEND.md`](../.orders/INTAKE-FRONTEND.md) §8) |
| **A command carries an `id` by a mark straight after its name, `[rev#core'x']`, which a PIN's literal names** (PY-1 a) | one character beside the name it marks, and no word added ([`INTAKE-PIN-SELECTOR.md`](../.orders/INTAKE-PIN-SELECTOR.md) §9) |
| **A PIN names a limit by a command with no name inside it, `[pin-rev[block]]` or `[pin-rev[section]]`** (PY-2 a) | the literal stays for names, and only a form refused before gains a meaning |
| **A pinned element with neither a name nor an `id` gets one in the XML, `<review id="rev-01">`, and the `<pin>` carries `ref`** (PY-3 a) | the model follows every PIN with nothing more to type |
| **A node in the stored positions is named by its own name and literals, numbered where two are alike** (PV-1 a) | an edit beside a node leaves it standing: 752 of 755 found again ([`INTAKE-2D-VIEW.md`](../.orders/INTAKE-2D-VIEW.md) §7) |
| **A bundle leaves out the positions of its series: `<configuration>` and its digest are written without them** (PV-2 a) | a picture does not move what an Order says |
| **The front-matter of a loose Order is JSON between two `---` lines at the head of its source, written into the bundle as its `<configuration>`** (PV-3 a) | `glyph-json` reads it, and the configuration of a loose Order stands where a series' does |

## 2026-12-17

The Regent's answers in the cloud run of the same day. In force.

| decision | reason |
|---|---|
| **The run develops every unit it can code until a question blocks it** | *"proceed what you might code until blocking questions."* |
| **PG-1 c: the engine answers `ck`, a call of both protocols, and `esc`, `xesc` and `walk` move to the page's side, in `glyph-transport.js`; `PAGE` holds no module of the JS core** | his pick on the card of `ORD-0002`, of a. the helpers written again in `glyph-transport.js`, b. `util.js` and `emit-ast.js` kept in `PAGE`, c. the engine answers `ck` |
| **The Explorer runs with no terminal window beside it** | *"i want to hide the terminal window. the Explorer needs to be more like a desktop app!"* |

## 2026-12-11

The Regent's order in the cloud run of the same day. In force.

| decision | reason |
|---|---|
| **An exception for testing: in this run the units are committed on their own tests, each seen failing before the code, and `npm run check` and `npm run check:rust` run once over the batch, before the review packet, in place of once per commit** | *"i order you to open an exception for testing at this repo and proceed development of the next Modules."* |
| **The development goes on to the next Orders of `EMS-004` that need no answer of his: `ORD-0001`, open, and `ORD-0004`, confirmed, built ahead of its bundle, which stays after `ORD-0002` (NUM-1 b)** | the same order |
| **The work of the run is ratified: `37bd4fb` (`ORD-0001`) and `199215e` (`ORD-0004`), and the registers** | *"i ratify your changes and also ratify your proposals. proceed."* |
| **The session's two proposals are ratified: the app opens a folder of Orders by `glyph --serve --orders <folder>`, and the routes of `/orders` answer only the app's own origin (`ForeignOrigin`) and take a run only as `application/json` (`NotJson`), so no page of another site writes through them** | the same answer |
| **`cloud` is pushed to origin** | the same answer, to *"Push `cloud` to origin?"* |

## 2026-12-10

The Regent's confirmation of three drafts of `EMS-004`, and his answers to NUM-1, EX-1, EX-2,
SC-2, ST-4 and PS-1 to PS-9 ([`INTAKE-PIN-SELECTOR.md`](../.orders/INTAKE-PIN-SELECTOR.md) §5,
[`INTAKE-FRONTEND.md`](../.orders/INTAKE-FRONTEND.md) §7,
[`INTAKE-ORDER-STATES.md`](../.orders/INTAKE-ORDER-STATES.md) §7), given in the cloud run of
the same day, and PX-1 and PX-2, which PS-6 and PS-7 left (the selector's intake §6 and §7), and VER-2. In force.

| decision | reason |
|---|---|
| **The drafts of `EMS-004/ORD-0001`, `ORD-0003` and `ORD-0004` are confirmed, each to be bundled as drafted** | *"i confirm drafts of ORD-0001, 0003 and 0004."* |
| **`ORD-0002` is drafted for the Regent to confirm, and `ORD-0002` to `ORD-0004` are bundled in order, so the queue keeps its numbers** (NUM-1 b) | *"NUM-1. b"* |
| **The spans Orders are the Rust's only, named as a known difference in the testkit** (EX-1 b) | *"EX-1. b"* |
| **The second spans Order moves the `minor` digit again** (EX-2 a) | *"EX-2. a"* |
| **A relationship saved on the plane lives in the source, as the operator its connector writes** (SC-2 a) | *"SC-2. a"* |
| **An Emission's category is a `state` field of its `EMS.json`, one of the four** (ST-4 a) | *"ST-4. a"* |
| **The PIN selector is the literal that names a binding, and any command may carry an `id`** (PS-1 c) | *"PS-1. c"* |
| **`[pin-rev]` pins the last `[rev` before it; where none stands before it, every `[rev`** (PS-2 a, c before the type is cast) | *"PS-2. a (before the [cmd] is cast in the document, act as **c**)"* |
| **A selector that matches nothing asks, `PinMatchesNothing`, on `pin_off`** (PS-3 a) | *"PS-3. a"* |
| **Several matches: the last inside the part; an id or a limit — the last block, the last section — chooses another** (PS-4 a) | *"PS-4. a (plus it must allow an ID or a limit, so to apply to "last block", "last section" or no parameter of ID to act as **a**)"* |
| **A chain pins each of its types, reaching every `[fmt[rev]]`, and the user is told so** (PS-5 b) | *"PS-5. b (it will actually apply to every `[fmt[rev]]`, so this must be noted to the final user)"* |
| **A level is not selectable; a named level may be called from outside its part, as an `export`** (PS-6) | *"PS-6. the levels aren't selectable, but if a level has a name, it may be called out of the loop, much like a Typescript "export" function at the end of file. this allows bigger flexibility and manipulation of results"* |
| **A PIN is a *remember this happened*, triggered when its command or case is called; it does not always write the meaning, and it helps the model map what is linked to where** (PS-7) | *"PS-7. good question... a PIN is a "remember this happened" to be triggered when that [cmd] or specific case is called (for when the user calls a [pin-part'x'] or sort of), so it won't always need to write the meaning, but help the Model map what is linked to where"* |
| **The tooltip shows on the source editor, on the plane, and in the VS Code extension through `glyph-lsp`** (PS-8 c) | *"PS-8. **c** is great!"* |
| **`pin_on` and `ask PinWithoutForm` are the selector Order's first commits, the Rust only** (PS-9 a) | *"PS-9. a"* |
| **A level written as a placeholder, `[part'h0',[ph-h1]]`, binds its name, and only such a level is called from outside its part** (PX-1 a) | *"PX-1a"* |
| **The `<pin>` carries `ref` to each element it pins, since the XML is the file the model reads and the model is always aware of the PINs an Order declares** (PX-2 a) | *"PX-2a, remember that the XML is the file read by the Model. the Model must always be aware of the PIN declared on the Order, which also includes the XML"* |
| **`EMS-004/ORD-0007` moves the `release` digit and the frontend digit when it closes, and the batch closes at 5.13.10.13; the `release` digit moves only on a change of the emitted or the grammar, never for the interface** (VER-2 a) | *"VER-2a(the frontend don't change the major version number, this was reworked: "a" moves only after major BR changes)"* |

---

## 2026-12-09

The Regent's answers to the frontend batch (FE, SC, [`INTAKE-FRONTEND.md`](../.orders/INTAKE-FRONTEND.md) §4),
the rule of several open Orders and the categories (OR, ST,
[`INTAKE-ORDER-STATES.md`](../.orders/INTAKE-ORDER-STATES.md) §3 and §4), the spans' version
(VER-1, [`INTAKE-DIAG-SPANS.md`](../.orders/INTAKE-DIAG-SPANS.md) §6), the claim, the
`deprecated` kind and the repair queue (CL, CO-4, RQ,
[`INTAKE-ORDER-COHERENCE.md`](../.orders/INTAKE-ORDER-COHERENCE.md) §13 and §14) and the PIN
(PN, [`INTAKE-PIN-TRAFFIC.md`](../.orders/INTAKE-PIN-TRAFFIC.md) §9), given in the cloud run of
the same day. In force. SC-2 is unanswered, ST-4 is asked again in clearer words, and the
name of the fourth category, *on-hold*, is the Regent's and is set against the conventions
in the same intake.

| decision | reason |
|---|---|
| **The frontend batch is F1 to F7, the PIN selector of step 7, and `DIAG-SPANS`** (FE-1 b) | *"FE-1:b"* |
| **The batch is a series of its own, `EMS-004`, *The Explorer*, with an `EMS.json` for the interface's conventions; `ORD-0006` stays in `EMS-003`** (FE-2 b) | *"FE-2:b"* |
| **F2 and F3 are built first, F1 beside them** (FE-3 a) | *"FE-3:a"* |
| **The frontend digit moves with each Order that moves it; the version every Order of the batch lands on may be computed at once, before the first is built** (FE-4 b) | *"FE-4:b (you may calculate the new version all at once, but "b" is my point)"* |
| **The screens follow the engine's moulds — *flow*, *decision*, *loop* and *fix* — and no *Review* mould is wired** (SC-1 a) | *"SC-1:a"* |
| **The page shows the engine's `def` of REV whole** (SC-3 a) | *"SC-3:a"* |
| **The Explorer takes the palette of the conventions — black with cyan, purple, dark-green and light-blue text, nothing greyish — and the screens' greys go** (SC-4 a) | *"SC-4:a"* |
| **Several open Orders, and the intake rule goes with the count: what arrives may enter an open Order that has not started** (OR-1 b) | *"OR-1:b"* |
| **Two open Orders may write the same file, each its own commit, the second rebuilding on the first — once it is validated that neither rewrites a block the other writes; where one does, each Order takes a new version, or one fresh Order carries the instructions of both** (OR-2 a) | *"OR-2:a (validate if the file won't have redacted blocks, or each will need a new version, or even, if possible, a fresh new ORD that contain instructions of both)"* |
| **A blocking question is one only the Regent can answer that changes what the Order builds, and an open question of the Order's intake also blocks; an Order behind one stays out of *open* until it is answered** (OR-3 a) | *"OR-3:a (also open questions of an intake)"* |
| **The `minor` digit moves with the first spans Order, and the `EMS.json` of the series follow it** (VER-1 b) | *"VER-1:b"* |
| **A claim raises a `note` of its own, `OrderClaim`, one per claim, naming what it claims, with no `<needs>` in the XML** (CL-1 a) | *"CL-1:a"* |
| **In the Rust only, named as a known difference in the testkit** (CL-2 b) | *"CL-2:b (Rust must be focused on so we may remove JS engine finally)"* |
| **An Order's category is a folder inside the series and inside `NEM/`, `open/` and `rework/`, the closed Orders where they are; closing an Order moves it up, and no closed Order moves** (ST-1 a) | *"ST-1:aok"* |
| **`queued/` is *open*; `parked/` becomes *on-hold*, a category of its own beside open, closed and rework, named to fit the conventions** (ST-2 a) | *"ST-2:aok (parked becomes "on-hold", as we need a name for this rather than "open" or "closed", but also must fit the conventions)"* |
| **A rework Order lives in `rework/`, and `glyph --check` refuses one whose claim does not replace a closed Order of its series** (ST-3 a) | *"ST-3:aok"* |
| **The count of a series is fixed in the Rust only; features enter the Rust engine, whole** (ST-5) | *"ST-5:no (features must now enter Rust engine for full)"* |
| **`deprecated` replaces: two Orders that deprecate each other are refused as a cycle** (CO-4 a) | *"CO-4:a"* |
| **`repair` leaves a closed Order in the queue until the categories exist, then refuses to move or remove it and offers *rework*; a closed Order that a repair modified recovers to the state its `EMS.json` declares, or its own package for a `NEM` Order** (RQ-1 a) | *"RQ-1:a (a modified closed Order affected by "repair" will recover to the state declared in its EMS, or its own package if it's a NEM)"* |
| **_Add to EMS_ moves a loose Order into the series the user picks: *Move to...* filtered to the series** (RQ-2 a) | *"RQ-2:a"* |
| **`PIN` takes `pin_on`, and `pin_off` stays for the selector of step 7, a PIN that does not apply** (PN-1 a) | *"PN-1:a"* |
| **A PIN with no form asks, `ask PinWithoutForm`, with a `<needs>` for the form** (PN-2 a) | *"PN-2:a"* |
| **`[pin-rev,fmt]` stays a chain, and the selector of step 7 decides whether a PIN pins more than one type** (PN-3 a) | *"PN-3:a"* |

---

## 2026-11-24

The Regent's word on the order of the work, given in the session that measured the
frontend. In force.

| decision | reason |
|---|---|
| **The frontend is finished, whole, before any new feature is wired.** The batch that finishes it is proposed in [`INTAKE-FRONTEND.md`](../.orders/INTAKE-FRONTEND.md), whose questions set its cut; what lies outside the cut waits for the batch to close | *"the main point here is to finish the frontend utterly before wiring new features."* |

---

## 2026-11-22

The Regent's answers to the questions `/regency:proceed` left after building
`EMS-002/ORD-0040`, RP-1 to RP-4 and CO-1 to CO-5
([`INTAKE-ORDER-COHERENCE.md`](../.orders/INTAKE-ORDER-COHERENCE.md) §12), and two
rules of his own. In force.

| decision | reason |
|---|---|
| **A claim that does not match is refused at `--bundle`, as `ORD-0040` built it, and the refusal offers `repair` as an option; the queue takes what `glyph --check` finds in Orders already written** (RP-1 b) | *"b, "repair" needs to be an option"* |
| **A moved Order adapts to the series it lands in — the destination's next number, its five files, the manifest's `order` and the block name the series declares — and the move always warns, for the Regent to confirm** (RP-2 a) | *"a, it adapts the ORD to fit the landing EMS and always warns about it for the Regent to confirm"* |
| **Both the Harness and the Regent repair: the Harness through the command line, `glyph --repair`, which comes first, and the Regent through the Explorer** (RP-3) | *"both the Harness and the Regent may do it, and allowing the Harness to go through CLI is faster approach. this starts germinating the idea of an MCP"*. The MCP is a line of [`STUDY.md`](../.sources/STUDY.md) |
| **Every finding proposes a destination; a misplaced ORD or a misplaced EMS is a software mistake, kept in a category of its own and listed whole, and the user says where each one goes, through the Explorer's `-Repair-` menu** (RP-4 b) | *"b, but "misplaced ORD" or "misplaced EMS" are software mistakes and must isolate in a category, listing all finding in a list and allowing the final user to specify where to move it"*. The menu, in his words, is in [`.ux/explorer/`](../.ux/explorer/README.md) |
| **A claim gets a diagnostic of its own, to be measured and proposed, in place of `ask UnboundReference`** (CO-1) | *"hmm... must investigate. maybe an specific warning for the situations fits better than "ask UnboundReference""*. Measured in [`INTAKE-ORDER-COHERENCE.md`](../.orders/INTAKE-ORDER-COHERENCE.md) §13 |
| **Bundling into a series moves to the Rust binary now, not at the JS exit** (CO-2) | *"move it now. we need to move it little by little, otherwise we won't ever retire JS"*. It applies J4 b of 2026-11-21: the skill calls an installed `glyph` and refuses by name where none is installed |
| **`glyph --check` holds `ORD-0040` itself, the first Order to make a claim** (CO-3) | *"keep it, by i do accept suggestions"*. The session's suggestion is in §13 of the intake |
| **The `EMS.json` row of [`GLOSSARY.md`](../.sources/GLOSSARY.md) §8 states the format, `ems-schema.json`** (CO-5) | *"must be treated as STALE from what i know. a simple state update should solve it"* |
| **Several Orders may be open at once, as many as the work allows while none waits on a blocking question.** Replaces the rule of exactly one open Order (2026-09-24, [`.constraints/`](../.constraints/README.md)) and the open-slot rows of 2026-11-20 and 2026-11-21 | *"the convention rule of only one ORD open at a time must be revisited. a better strategy is to work on how many ORDs are possible as long as no blocking questions are met"*. What the rule keeps and what it drops is measured in [`INTAKE-ORDER-STATES.md`](../.orders/INTAKE-ORDER-STATES.md) |
| **The Orders of a series and of `NEM` are kept in three categories — open, being worked on; closed, finished and not worked on again; rework, in the queue as a correction to a closed Order — and the same three apply to Emissions** | *"the NEM's and EMS's Orders must be separated in 3 categories for better adoption of sudden changes ("open" -> ORD is open and being worked on; "closed" -> the ORD is treated as finished and won't be worked on; "rework" -> this ORD is in the queue as a correction to an already closed Order; the same categories apply to Emissions)"*. How they are kept is [`INTAKE-ORDER-STATES.md`](../.orders/INTAKE-ORDER-STATES.md)'s to propose |

CO-4, whether `deprecated` supersedes, is asked again with its detail in
[`INTAKE-ORDER-COHERENCE.md`](../.orders/INTAKE-ORDER-COHERENCE.md) §13.

---

## 2026-11-21

The Regent's answers to the 54 questions of the sheet
[`PERGUNTAS-2026-11-20.md`](../.plan/PERGUNTAS-2026-11-20.md), returned in two parts on
the same day, and to the questions the session asked while building `EMS-003`. Each
intake holds its answers in a section of its own. In force.

| decision | reason |
|---|---|
| **The 2D view: an edit changes the tree and `fromAST` writes the source; the seven connectors of §3 are drawn and edited; a section, a block and a part are frames; the icons are a normalised set; `binds` and `ref` enter the envelope, and the `ast` hashes move by decision; the plane is a surface of its own, with the source beside it** (V1 a, V2 a, V3 a, V5 a, V6 b, V7 b) | *"a."* to each, the session's recommendation. [`INTAKE-2D-VIEW.md`](../.orders/INTAKE-2D-VIEW.md) §6 holds the signed model |
| **A position on the plane lives with the series: in the `EMS.json` of the series the Order belongs to, and, for a loose Order of `NEM/`, in the Order's own front-matter; the computed layout is the default** (V4) | *"b, per EMS. when the ORD is NEM, then it's in the ORD. the EMS config file handles position; the ORD front-matter handles position."* The position is a fact of the series, not of the user's machine, so it is in the repository. `EMS-003/ORD-0006` said the opposite and is emitted again |
| **The generated XSD describes the ORD's declaration; its source is that declaration, and the W3C XSD is its projection, written when a tool asks for it; it travels inside the package, in `<schema>`** (X1 a, X2 c, X3 a) | *"a."*, *"c."*, *"a."*, the session's recommendation |
| **The engine validates the XML with a validator of its own, in each engine, and the two validators are two Orders** (X4 a) | *"a. we need to keep caution here. it is needed to build JS and Rust validators, and this may fit two new ORDs."* Step 1 of the trail is two Orders: the JS validator first, the Rust one after, held by the oracle |
| **The gate runs where an XML enters from outside the engine and over every bundle under `.orders/` in `npm run check`, and what it finds is logged under `.orders/`** (X5 b) | *"b. logging would also be helpful; may it be inside `.orders/`."* The log's shape is the Order's to propose |
| **Both engines build the XSD, the JS first, and the trail confirms that the JS leaves cleanly and the Rust takes over** (X6 a) | *"a. let's confirm JS will leave correctly and Rust will take over."* |
| **`EMS.json`: the ratified fields only, the Orders staying in the spec; the configuration enters each package whole, with its digest; `engine` names the version new Orders are bundled with; the traffic's read half is derived from `[ctx]`; the session drafts the first `EMS.json` of each series** (E1 a, E2 a, E3 a, E4 a, E5 a) | *"a."* to each (*"a,"* for E2), the session's recommendation |
| **The item scheme: `root-x` only on a root that has items, `x` the root's own name, written as the attribute `origin`, two digits and three past 99** (I1 a to I4 a) | *"a."* to each, the session's recommendation |
| **The PIN is one command, `PIN`, whose chained operand chooses the form: `if`, `else` and `case`, the last two valid only chained to it; one element, `<pin form>`; and the PIN in the *Frame* category** (N1 a to N4 a) | *"a."* to each, the session's recommendation |
| **An Order invokes a skill with the `[skl'name']` it already writes, resolved against the `invoke` of the `EMS.json`; a predefined action is a named entry of that `invoke`, and `<invoke>` may carry a `source=""` attribute that names where it resolved; the check runs at `--bundle` and again when the Harness follows the Order** (K1 a, K2 a, K4 b) | *"a."*; *"a. it may add an attribute `source=""` to `<invoke>` so to solve this problem."*; *"b."* |
| **The Explorer's generic skills live inside the binary, immutable and out of the Explorer's reach, and an emitted bundle carries the generic skills it uses** (K3 b) | *"b. needs to be immutable and inaccessible to the Explorer itself. any changes may break the engine, and it could result in the need of a regeneration of EMS-000, which is a concern we don't want the final user to face. also, when emitted, the generic skills must also come with the bundle, so any Harness may read and follow the XML directly on input."* Against the session's a: a user's edit can no longer reach them, and a Harness reads the bundle without the binary |
| **The Explorer's shell is `tauri`, in a binary of its own, `glyph-shell`, in a workspace outside `rust/`; the ADR of [`INTAKE-EXPLORER.md`](../.orders/INTAKE-EXPLORER.md) §3 is signed naming `tauri`; the page goes by the relay only, and the views move into the engine panel by panel** (S1 a, S2 a, S3 a, S4 a) | *"a, but not sure. "no dependencies" is proven something nearly impossible to maintain strictly. let's hope `tauri` is the only or kind of dependencies `Glyph's Explorer` will rely on."*; *"a."* to the other three. Against the session's S1 b (`wry` + `tao`, 78 crates on Windows against 209): the ADR pins `tauri` at an exact version, its tree measured by O7, and a second webview crate needs an ADR of its own |
| **Everything JS leaves, the repository's tooling included; once the JS engine is gone, the Rust is held by conformance vectors written from the spec, `conformance/golden.json` grown until it covers what the oracle covered; the three tools leave first** (J1 b, J2 b, J3 a) | *"b."*, *"b."*, *"a."* Against the session's J1 a and J2 c: `npm run check` and `test-corpus.js` leave too, and no frozen export of the oracle stays beside the Rust tests, so the vectors must cover what the oracle covers before the JS engine leaves |
| **The skill calls an installed `glyph`, and refuses by name where none is installed; the install grows to Linux and macOS, and the installer checks for the plugin and asks to install it** (J4 b) | *"b. the installer must check and ask for installation of the plugin."* |
| **The burn fences: the raw fence carries its body verbatim, every logic block burns as the open fence carrying its rules, the Rust only, and the pin is the empty `KNOWN` with an `H` case** (F1 a, F2 a, F3 b, F4 a) | *"a."*, *"a."*, *"b."*, *"a."* Against the session's F3 a: the JS burn keeps the defect until it leaves, and the oracle names the nine `hgml` differences |
| **The diagnostic spans: T and N first, R, P, L and D in an Order of their own; a pair takes the second node's span, a template body the invocation's, the document a span of its own; both engines, walking towards Rust only** (D1 b, D2 a, D3 a, D4 a, D5 a) | *"b."*, *"a."*, *"a."*, *"a."*, *"a. treat it to walk towards Rust-only in the following versions."* |
| **A user's `EMS.json` is checked against a hand-written `ems-schema.json` beside `ast-schema.json`; the `xsd` field is written in the notation of the Order's declaration** (E6 a, E7 a) | *"a."* to each, the session's recommendation |
| **The coherence check holds only the Orders bundled after the Order that builds it, and reads the 54 closed ones as emitted; an Order writes its claim anywhere in its source, read from the AST; `.orders/NEM/` is made by the first loose Order emitted into it** (C1 a, C2 a, C4 a) | *"a."* to each, the session's recommendation |
| **The `repair` queue is one file per series, beside its `EMS.json`** (C3 b) | *"b."*, against the session's a (one file for the repository): the queue lives with the configuration that `repair` relies on, as the Regent's word of 2026-10-15 puts the paths there |
| **The Rust alone extracts `relates[]` and runs the coherence check** (C5 b) | *"b."*, against the session's a: the walk towards Rust only of D5. The JS neither extracts nor checks, and the oracle holds nothing of it |
| **Under F3 b, `H-16`'s `KNOWN` keeps `OC-12` and `R-04` while the JS burns; a Rust count over every declared burn holds 116 of 116 with none known** (F4 a, read with F3 b) | *"a."*, the session's reading of the two answers, asked after the sheet |
| **A loose Order's front-matter, with its positions, enters what `--bundle` emits** (V4, the question it left) | *"b."*, asked after the sheet. `EMS-003/ORD-0006` is emitted again as its version 3 to say it; the shape of the field is still that Order's to measure and bring back |
| **The envelope's `schema` is 3: `binds` and `ref` are required keys of `ast-schema.json`** | *"I ratify"*, over the session's decision while building `EMS-003/ORD-0003` |
| **The version does not move with `EMS-003/ORD-0002` and `ORD-0003`; the batch moves it once when it closes** | *"I ratify"*, over the session's decision, by the rule of 2026-10-25 |
| **After `EMS-003/ORD-0005`, the open slot goes to step 1 of the trail, the XSD, its JS validator's Order first; `/regency:proceed` builds both and commits nothing, and the Regent runs the commit cycle when they are done** | *"good idea, go on with it. when finished, i'll run commiting command."*, to the session's recommendation: step 1 unblocks steps 2, 3, 4, 8, 10 and 11, and through them `EMS-003/ORD-0006`. `ORD-0004` closes in the working tree, and its commit is the cycle's |
| **The icon generator of `EMS-003/ORD-0002` is Rust: a tool crate, `glyph-icons`, run by `npm run check` as `glyph-vpath` is** | *"Rust"*, asked in the session after the close of `ORD-0001`, since J1 b takes the repository's tooling out of the JS too. No new JS script enters to leave later; the page reads what the crate writes |
| **`EMS-003/ORD-0002` keeps the open slot; the queue may be renumbered where its order needs fixing, and a workaround is welcome so long as each ORD keeps its goal and the detail of its instructions** | *"keep the way it is, renumber if needed to fix the queue. workarounds are welcome, as long as the ORDs maintain their goal and instructions' detail."* The answered engine Orders — the XSD, `BURN-FENCES`, `DIAG-SPANS` — wait for the slot behind it |

---

## 2026-11-20

The Regent's answers, given in the session, to B1–B4 of
[`INTAKE-BURN-PLACEHOLDER.md`](../.orders/INTAKE-BURN-PLACEHOLDER.md) §5 (issue #12). In force.

| decision | reason |
|---|---|
| **The hole's name is fixed in both engines, in one Order** (B1) | *"both. this will take some time... maybe some weeks pure coding. not a problem, but a true challenge. hope we keep it on track with quality, safety and efficiency."* The skill and the plugin run the JS engine |
| **The engine writes a hole's name in lowercase, and reads it in any case** (B2) | *"it must be all lowercase, but accept any. i'm aware of the mistake."* Lowercase everywhere the engine writes the name, so the burn and the XML `slot` agree, and the reread changes nothing. The template binding already reads any case. Measured: no declared source and no Order source has an uppercase hole name, so no digest moves beyond the three of the intake's §3 |
| **The Order moves the `minor` digit** (B3) | *"minor, to be calculated by each issue."* Each issue's Order works out its own count when it closes |
| **The suite pins the reread: an `H` case for the hole, and a count over every declared burn, with `OC-12` and `R-04` named as known** (B4 a) | *"in accord."* |
| **[`EMS-003/ORD-0001`](../.orders/EMS-003/README.md) is set aside, and the fix opens as [`EMS-002/ORD-0035`](../.orders/EMS-002/README.md)** | *"1a"*, the session's recommendation, after `/regency:proceed` found the open slot taken. This follows the precedent of `ORD-0011` on 2026-09-24: the Order stays issued, leaves the slot, and takes it back when the `ORD-0035` closes, still waiting on V1 to V7. `EMS-002` is the engine's series, and it holds the burn fixes `ORD-0019` to `0021` |
| **4.7.10.09 accounts for every Order closed since 4.7.10.08, EMS-002 `ORD-0032` to `ORD-0035`** | *"it should account."* `ORD-0032` to `0034` closed without moving the number; the changelog entry of 4.7.10.09 names all four |
| **The stash `Teleport auto-stash` of 2026-11-20 joins the hooks journal and is dropped** | *"2a"*. Its one line, a `SubagentStop` of 11:33, goes into the journal in timestamp order, so neither side loses a line |

---

## 2026-11-18

The Regent's answers, given in the session to the four questions `/regency:proceed`
asked when it stopped. In force.

| decision | reason |
|---|---|
| **The measurement of the context objects waits for the XSD: its instrument measures against what the engine's generated XSD declares, once step 1 of the trail builds it** | *"Wait for the XSD"*, the session's recommendation. The frontier of *item* is that XSD applied to the XML's content (2026-10-15), so the question the instrument answers is read from it ([`INTAKE-XSD.md`](../.orders/INTAKE-XSD.md)) |
| **The two measurements the virtual paths owe stay owed** | *"Keep them owed"*. The comparison arm counts the transcripts on the Regent's machine, and the third arm needs an MCP transport that does not exist; the [study register](../.sources/STUDY.md) holds both |
| **The work of `/regency:proceed` of 2026-11-17 is committed, and the session line pushed** | *"Commit and push now"*, the session's recommendation: split commits, green at each, the hooks journal last and alone; `ccr-04390c85-f2px0y` only, never `main` |
| **The `note` of `package.json` states the present: the core lives in the thirteen modules of `scripts/core/`** | *"Rewrite to the present"*. The registry pendency of the [`.plan`](../.plan/README.md) that named it leaves |

---

## 2026-11-17

The Regent's answers, given in the session to the four questions `/regency:proceed`
asked before working the queue before the gate. In force.

| decision | reason |
|---|---|
| **The session line takes the newest work: `main`, `claude/inspiring-mendel-vt8atd` and `explorer-screens` are merged into `ccr-04390c85-f2px0y`** | *"Merge both here"*, the session's recommendation, asked because `/regency:proceed` does not merge on its own. The queue before the gate runs on top of them; `main` stays the Regent's to push |
| **The [`EMS-002/ORD-0033`](../.orders/EMS-002/README.md) and the `ORD-0034` are accepted** | *"Accept both"*. The two items in review, `EFF-8-PART` and `ORD-0011-parked`, leave the work ledger |
| **The Rust toolchain is pinned: `rust-toolchain.toml` names 1.97.0, with `rustfmt` and `clippy`** | *"Pin 1.97.0"*, the session's recommendation. With `cargo fmt --check` and `clippy -D warnings` in `check:rust`, an unpinned toolchain turns the gate red on a machine whose stable moved, with no code changed |
| **A module of the [`ladder.toml`](../.plan/ladder.toml) built before a dependency is done stays `started`, and its line names the ORD that built it** | *"Ratify all five"*, over the session's decision of 2026-11-07: `ladder.js --check` refuses `done` over a dependency that is not `done` |
| **The levels of a `[part]` after its name travel as `<user-input>`, one per literal, in the order written** | the same answer, over the session's decision in the `ORD-0033`: P3 b gives one literal per level and P5 a keeps the label as written until the Order of the item scheme, so a new attribute or element for the level would move the emitted output without a decision |
| **What holds a part is a `[block` at any height above it; a `[section` alone does not, nor the segment's `<block once>`** | the same answer, over the session's decision in the `ORD-0033`: the design says the part slices a block, P4 a asks which block when none holds it, and the segment's wrapper is not a block the author wrote |
| **A part with no name is `fix`, `MissingStructName`: `PT` enters `NAMED_STRUCT`** | the same answer, over the session's decision in the `ORD-0033`: P2 a makes the first literal the name, as in a block or a section, where a missing name is broken structure |
| **`PT` sits in the *Frame* category of the palette, and the `n` of an older `<part>` reads back through `fromXML` as a literal** | the same answer, over the session's decision in the `ORD-0033`: `PT` is a structure piece beside `SECTION` and `BLOCK`, and a document emitted between 2026-10-25 and 2026-11-11 carries `n`, which would otherwise vanish on the way back |

---

## 2026-11-11

Respostas do Regente, escritas na sessão, às vinte e três perguntas numeradas do
checkup de 2026-11-10: o portão da `ORD-0033`, a trilha até o Explorer final, e as
que esperavam de antes.

| decisão | razão |
|---|---|
| **O `[part]` é um comando só: `PT` passa a ser o `struct` que fatia um bloco** (P1) | *"a"*, sobre a proposta medida do [`INTAKE-PART.md`](../.orders/INTAKE-PART.md) §4. O gloss de `PT` se reescreve no `GLOSSARY.md`, e o elemento segue `<part>` |
| **O primeiro literal é o nome da parte: `name` e `binds`** (P2) — o `n` de `<part>` assinado em 2026-09-27 se aposenta | *"a"*. Uma referência resolve para a parte e o `<schema>` a declara, ao lado das seções e dos blocos. Substitui a leitura da `ORD-0017` para o `<part>`; o `cond` do `<if>` fica |
| **Um literal por nível: `[part'h0','h1','h2']`** (P3) | *"b"*, contra a recomendação da sessão, que era os rótulos separados por vírgula num literal só |
| **Uma parte fora de um bloco emite como escrita e pergunta qual bloco ela fatia** (P4) | *"a"*: `ask`, um `<needs>` |
| **A `ORD-0033` carrega o rótulo como escrito; resolvê-lo como ponteiro espera a Ordem do esquema de item** (P5) | *"a"*. Nenhum hash de `xml` se move por esta Ordem |
| **No exemplo do desenho, `[block'prepare'` é irmão de `[block'ingredients'`** | *"a"*: faltava um `]` no exemplo, e as verificações da Ordem tomam a leitura de irmãos |
| **A trilha até o Explorer final e a fila de antes do portão entram no [`.plan`](../.plan/README.md) §5 e no registro de trabalho** | *"a"*. Uma proposta medida é um intake, não uma Ordem: a sessão as escreve enquanto um portão espera, e o Regente responde os portões em lote |
| **A versão final do Glyph Explorer é a superfície de EMS no app instalado mais a saída do JS** | *"b"*. A linha do LSP e do VS Code fica fora do corte, como série própria |
| **A página também sai do JS; a rota fica aberta, e um app de desktop em Rust é admitido** | *"b (i might change my mind about how to port the Explorer efficiently. if needed, more useful for people and better for distribution and later releases, we may rely on Rust to deal with a desktop app solution. i want your pov about it also, if there is an alternative away from Node and yet in Rust.)"* A rota se mede num intake antes de qualquer Ordem; a régua das crates de 2026-09-27 (O7) segue em vigor até ele dizer outra coisa, e ela gradua `wry` + `tao` como `fix` |
| **O `fmt` e o `clippy` entram no `check:rust` sem Ordem** | *"a"*: é arrumação, e o `proceed` pode fazer. É o que segura a M06 em `started` |
| **O trabalho do plugin que estava fora do registro é adotado e commitado** | *"a"* |
| **O conjunto de checagens de saúde vale como proposto, ratificado inteiro** | *"a"* e *"a"*: `.shortcuts/.health/`, onze tópicos ratificados em 2026-11-11 |
| **A saúde vigia os dois pipelines: a CLI e a relay, cada um pelos dois motores** | *"c (both.)"* |
| **O `.history/study.md` se retrabalha** | *"a (if new features are expected. also would be great providing your suggestion. may ignite some intakes in the future. very useful indeed.)"* A sugestão da sessão vai na resposta, e a forma é dele |
| **O layout alvo é o Orbital clássico** (R1) | *"b"*, sobre as colisões do [`INTAKE-RESTRUCTURE.md`](../.orders/INTAKE-RESTRUCTURE.md) §4. A `ORD-0011` chapada deixa de estar estacionada por falta de resposta |
| **O ponto antes do nome fica, e os arquivos de dentro seguem o `_ORBITAL`** (R2) | *"b (if Rust don't support uppercase, aok to not do it. even so, must follow _ORBITAL architecture - along a naming exception for this case.)"* |
| **As decisões ficam num arquivo de rodadas datadas, e o `.constraints/` à parte** (R3) | *"a"* |
| **A numeração das Ordens segue por série, e o regency se ajusta a ela** (R4) | *"a (Regency must be used to update and make it fit this decision. some points may also need alignment. the numbering stays *per-series*.)"* O `.orders/README.md` que o regency montou diz *flat and sequential*; o ajuste é trabalho no regency |
| **As specs de papel não ganham casa no projeto** (R5) | *"a (no need to do so.)"*: a resposta é a do plugin |
| **Os 21 documentos e stores da linguagem vão para o eixo dos fatos** (R6) | *"c"*. Move as 318 menções e os caminhos que nove scripts leem, medidos no §3.4 do intake |
| **Uma atualização traz as stores novas, e nunca em silêncio: o usuário escolhe entre três atos** | *"a (and push the user's edited ones with a prefix while restoring the originals, now updated with the latest version. always notify the user this will happen, so they can choose to "push and prefix", "overwrite with incoming changes" or "push and prefix the incoming changes (preserve edits)".)"* A store que ninguém editou se atualiza; a editada pede a escolha. Muda o `--install`, então entra como Ordem |
| **A `ORD-0032` fica como foi construída: uma Ordem para as duas respostas, e o motor sem estado** | *"a"* |
| **A extensão VS Code espera o Explorer funcionando** | *"later, later. no problem if this get somewhat outdated. this is a test - and it passed very well - but not the ideal we're looking for. the extension will be more useful after the Explorer is running and all-functional."* |

The Regent's answers, the same day, to the session's view on the desktop route and to
the six questions that closed the round. In force.

| decision | reason |
|---|---|
| **The Explorer's shell goes by a webview crate, Tauri first, so it stops depending on Windows and Edge** | *"guess we'll need to take the webview crate (i heard Tauri is a good choice) if aiming to improve the Explorer over Windows, which will not far in the future become a nuisance. let's do this!"* It takes the place of the `msedge --app` window of `EMS-001/ORD-0014` once built. The crate rule of 2026-09-27 (O7) grades Tauri and `wry` + `tao` as `fix`, and `crate-weight.js` refuses them in `check:rust`; so the Order that brings the crate opens with the measurement and the ADR that amends O7 for the shell, drafted in `INTAKE-EXPLORER.md` for his signature, as the norm of 2026-09-24 on signed ADRs asks |
| **`.history/study.md` becomes the study register** | *"your suggestion for study.md is ratified by me."* One row per question worth measuring before anyone designs: the question, what would decide it, the instrument, the status, and the intake it became. It leaves the attic for the facts axis, and the owed measurements of the [`.plan`](../.plan/README.md) point at it |
| **The Codex files: `AGENTS.md` points at `CLAUDE.md`, `.codex/config.toml` is ignored, and the two unchecked skill copies are deleted** | *"a"*. `skills/` and `.agents/skills/` were byte copies of `.claude/skills/glyph-markup` that no check held |
| **A grant given to the Judge — for a session, as a behaviour rule or as a repository rule — survives the hooks for destructive acts** | *"the power i gave to the Judge for a session, a behaviour rule or a repository rule must survive the hooks for destructive actions. this way, building autonomous workflows will be no more headache and human reviewing (or "yes"-ing every bash command)."* The hooks are regency's, so the rule is checked there; this repository holds no grant today |
| **The restructure runs right after the `ORD-0033`** | *"right after ORD-0033."* |
| **The [`EMS-002/ORD-0034`](../.orders/EMS-002/README.md) is emitted: the restructure** | *"i ratify the emit of the restructure Order"*, once the `ORD-0033` closed. It carries out the parked `ORD-0011`, opens with the measured map of [`INTAKE-RESTRUCTURE.md`](../.orders/INTAKE-RESTRUCTURE.md) §5, and stops at his gate, the questions M1 to M5 of §6 |
| **The gate of the `ORD-0034`: the plan's files keep their names (M1), the changelog axis stays (M2), the 21 files of the language move together into `.sources/` (M4), and the path index carries each old path as an alias, the acts staying as emitted (M5)** | *"a"*, *"a"*, *"a"* and *"b"*, each the session's recommendation, over the map of [`INTAKE-RESTRUCTURE.md`](../.orders/INTAKE-RESTRUCTURE.md) §5 and §6. M3, the entry, was not asked: `.shortcuts/README.md` stays the entry |
| **The 2D view: the delivered icons organise a 2D view of a package, edited by visible links of different types, and XML Orders describe the feature** | *"the icons i just sent must be used to organize a 2D intuitive view and enable editing via visible links with different types of operations and connectors. there must be XML Orders describing the details of this bigger feature."* The icons are kept as delivered in `.scope/asset/glyph-icons/` |
| **The feature is a series of its own, [`EMS-003`](../.orders/EMS-003/README.md), and every Order of it is bundled now with one open** | *"New series EMS-003"* and *"All bundled, one open"*, each the session's recommendation: `ORD-0001`, the model, is open and stops at the questions V1 to V7 of [`INTAKE-2D-VIEW.md`](../.orders/INTAKE-2D-VIEW.md) §5; `ORD-0002` to `ORD-0006` wait in `EMS-003/queued/`, out of the open slot, each opening when the one it depends on closes |
| **The E-06 is ratified as written** | *"i ratify."* Measured the same day on engine 4.7.10.08: the source emits with no diagnostic, and carries no `origin="item"`, in the XML or in the AST, because the item scheme is decided and not built. It enters `conformance/` with the Order that builds the scheme, which is what gives it the node it exists to prove |
| **The nine items in review are accepted** | *"aok. accept it all."* They leave the work ledger |

---

## 2026-11-07

Palavras do Regente trazidas à sessão nesta data, em resposta às seis recomendações da
reconciliação e ao pedido do val.

| decisão | razão |
|---|---|
| **O val da `ORD-0014` está feito, a `ORD-0014` fecha, e a EMS-001 fecha com ela** | *"feito! o output da ORD está em Downloads."* A sessão instalou o binário de release e abriu o app pelo atalho, a pedido dele (*"instala e abre a janela daí"*); ele emitiu a `ORD-0001`, e o [retorno](../.orders/EMS-001/RETURN.md) guarda a medição dessa Ordem contra uma aba |
| **O projeto se ajusta ao regency 3.3** pelo plano `UPD-94d33032` | *"good. proceed with all recommendations."* O plano só carimba: 1/1, nenhum `.template` novo. Está em `13139ae` |
| **A linha paralela `ccr-25b46078-6uxsw5`, `plumbing` e `testing` fica como está e não se mescla** | na mesma resposta. Ela saiu de `afed370` e traz outra `ORD-0013`: um `.msi` com node, na versão 3.6.9.07, contra a resposta de 2026-10-16, que deixa o node fora do instalador, e o val de 2026-10-21 sobre o caminho A. Uma mesclagem de teste da `ccr` na `main` conflita em 18 arquivos. O registro está no [`.plan`](../.plan/README.md), *Adiado por decisão* |

Respostas do Regente, na mesma data, à revisão medida do journal dos hooks (pop-up de uma sessão no
regency). Estão em vigor e confirmam a decisão de 2026-10-16 sobre o journal.

| decisão | razão |
|---|---|
| **O journal dos hooks segue versionado; o ciclo de commit o commita por último, sozinho, sem perguntar** | *"Tracked, cycle commits it (a)"*. Desde `f2124a8`, 19 commits o carregam, 4 sozinhos, 2 deles logo antes de um update. O `vp.py trace` e o `migrate.py apply` do regency o nomeiam numa linha, sem contá-lo como trabalho |
| **Onde o journal mora é regra do `library/hooks.md` §4 do regency; o `.gitignore` daqui aponta para ela** | *"hooks.md §4"*. O `.gitignore` abre exceção ao `checkpoints.jsonl` dentro de `.virtual/*` |

Respostas do Regente, na mesma data, à pergunta de qual é a próxima emissão.

| decisão | razão |
|---|---|
| **A [`EMS-002/ORD-0033`](../.orders/EMS-002/README.md) é emitida: o `[part]` restaurado** | *"i ratify the emit of ORD-0033"*, sobre a recomendação da sessão: o `[part]` vem primeiro porque o seletor do PIN seleciona pelos rótulos dele. A Ordem abre com a proposta medida do [`INTAKE-PART.md`](../.orders/INTAKE-PART.md) e para no portão dele, a forma de 2026-09-27 |
| **O XSD vale gerado pelo motor, nunca escrito à mão, e um portão o confere contra o conteúdo do XML, divergência sendo `fix`** | *"i ratify the XSD-GATE"*. A proposta de agente do [`INTAKE-EFFECTS.md`](../.orders/INTAKE-EFFECTS.md) §8.1 passa a norma: sem o portão, o XSD seria uma segunda fonte de verdade ao lado do AST. É a base do primeiro campo da `EMS.json` |
| **A coerência entre Ordens e o `repair` são o que habilita o Explorer de EMS** | *"coherence between Orders and the \"repair\" option is very important to finally enable the explorer of EMS."* A fila depois da `ORD-0033` segue a dependência: o XSD gerado e o portão, a `EMS.json`, e então a aresta declarada com o `repair` como fila ([`INTAKE-ORDER-COHERENCE.md`](../.orders/INTAKE-ORDER-COHERENCE.md) §9) |

## 2026-11-02

Palavras do Regente trazidas à sessão em 2026-11-02, em resposta às três
perguntas que ela fez depois de absorver a extensão VS Code, e o pedido de
2026-10-27 que a originou.

| decisão | razão |
|---|---|
| **A extensão VS Code é feature oficial, em [`vscode-extension/`](../../vscode-extension/README.md), com a autoria do Regente preservada** | 2026-10-27: *"i produced vs code extension today at a forked repository co-authored by me and Copilot. instead of creating a pull request, i decided to take it directly here to ask you to absorb it and push as an oficial feature. it's better like this, so my own contribution stay always present."* Os commits saem com o Regente como autor e o Copilot como coautor |
| **O layout do formatador é o que as Orders do repositório já seguem** — [`INTAKE-VSCODE-AUTHORING.md`](../.orders/INTAKE-VSCODE-AUTHORING.md) §3 | *"ratifico."* As regras foram lidas das 43 fontes `.pgml` e `.hgml`, e formatar deixa as Orders da `EMS-001` e suas queimas como estão |
| **O projeto se ajusta ao regency 3.0** pelo plano `UPD-74c1741d` | *"aok."* |
| **O [`production.pgml`](../../.scope/generics/production.pgml) se reescreve como exemplo da versão corrente** | *"pode atualizar o production.pgml se puder alimentar o conceito e orientar o futuro do Glyph através de um exemplo concreto da última versão."* `.scope/` é matéria-prima do Regente, só leitura para agentes: a sessão escreve a versão e o Regente a põe lá |

## 2026-10-31

| decisão | razão |
|---|---|
| **As três leituras construídas da inclusão ficam como estão** | respondido no questionário de 2026-10-31: *"Keep: sibling in sequence"*, *"Keep: only after [ph-"* e *"Keep, reading as scoped"*. Um elo no nível do bloco é irmão em sequência, o sujeito dele o resultado do que vem antes (GLOSSARY §0.3); só a bareTag escrita logo depois de `[ph-` nomeia o buraco; uma palavra de modo com operando o escopa, e a SIGNATURES §6 diz isso |

## 2026-10-30

| decisão | razão |
|---|---|
| **O motor passa a 4.7.10.08 — os quatro dígitos sobem um cada; o snapshot, o oráculo e a conformidade se movem pelo `engine=`** | a regra de 2026-10-25, *"Once per batch"*, executada quando o lote fechou na `EMS-002/ORD-0031`: cada dígito pela maior mudança do lote, pela tabela do [`.changelog`](../.changelog/README.md). Os 118 hashes de `xml`, de `ast` e de `hgml` que o número carrega, os cinco exemplos e os cinco goldens de `conformance/` se movem pelo número; o [`CHANGELOG.md`](../../CHANGELOG.md) diz por que cada dígito subiu |
| **O regency 3.0 entra no projeto** | pedido pelo Regente ao chamar o extreme-go-horse: *"Apply the update first"*. O plano `UPD-74c1741d` carimbou `.shortcuts/regency.json`, criou dois READMEs e pôs seis modelos `.template` ao lado dos READMEs que o projeto editou, sem reescrever texto do projeto |

## 2026-10-26

| decisão | razão |
|---|---|
| **Snapshot regenerado: o `xml` do P-07 e do P-15, e o `xml`, o `ast` e o `hgml` do OC-01, pela aposentadoria do dois-pontos** | as respostas de 2026-10-25 e 2026-10-26, executadas pela [`EMS-002/ORD-0031`](../.orders/EMS-002/README.md): o `name` de uma `section` e de um `block` sai do primeiro literal, e o P-07 e o P-15 são as fontes declaradas que os nomeiam; o OC-01, `[crit: a,b,c]`, passa a ser a fonte declarada do `RetiredColon`, e o texto dele vira operando. Nenhum outro hash se move; a versão se move quando o lote fecha |
| **Snapshot ampliado: 116 → 118 fontes, nenhum hash movido** | a `OC-14` e a `OC-15` são as fontes declaradas dos códigos novos `TemplateUnknownParam` e `TemplateDefinedTwice` da [`EMS-002/ORD-0028`](../.orders/EMS-002/README.md), pela regra da M01: uma fonte declarada por código de diagnóstico. Os 116 hashes anteriores não se movem |
| **Uma cerca `[logic]` se nomeia pelo primeiro literal: `[logic'calc']…[/logic]`** | respondido no questionário de 2026-10-26: *"[logic'calc'] opens it"*. Com o dois-pontos aposentado, o `[logic` com um literal logo depois, fechado por `[/logic]`, é a cerca nomeada, `<logic name="calc">` — a mesma regra do bloco e da seção |
| **O dois-pontos se aposenta como reconhecedor em `ask`, e o texto fica** | respondido no mesmo questionário: *"Recogniser, ask only"*, depois de o Regente dizer em 2026-10-25 que o `:` não deve existir (*"`:` is typed by SHIFT + ; … the name attribute should be the first parameter typed as literal. this also limits names to exist only within certain [cmd], which is valid and intentional"*). `[x: texto]` pergunta em `ask` e nomeia a forma `[x'texto'`, e o texto segue no documento como operando, então nada some; o `name` existe só no `block`, na `section` e na cerca `[logic]`, pelo primeiro literal. O `AmbiguousSlotOrder` se aposenta com o dois-pontos |
| **As outras posições em que um comando conhecido some entram pela mesma regra do elo** | respondido no mesmo questionário: *"Yes, same rule"*. Depois de prosa, de `;` ou `,`, de um humor, de `[/raw]`, no começo do documento, com espaço depois do traço e em `--crit`: onde um nome conhecido toca um `-` que abre uma palavra, ele é elo de cadeia do escopo em que está, a regra da `EMS-002/ORD-0025`; `->`, `x - y` e `well-known` seguem prosa |
| **Um `[on]` solto é o comando ON com uma `note`** | respondido no mesmo questionário: confirmado. A `EMS-002/ORD-0024` o construiu assim |
| **Três leituras construídas esperam a leitura do Regente** | no mesmo questionário, o Regente não confirmou: o `[ctx]-crit` no nível do bloco ligado como sequência ao bloco, o nome do buraco só na bareTag logo depois de `[ph-`, e a leitura escopada de `[off'x']`. Seguem como foram construídas, e cada uma volta a ele com a alternativa escrita |

## 2026-10-25

| decisão | razão |
|---|---|
| **Snapshot ampliado: 115 → 116 fontes, nenhum hash movido** | a `OC-13`, `[crit'x'][on] the rest is read`, é a fonte declarada do código novo `UnmatchedOnMode` da [`EMS-002/ORD-0024`](../.orders/EMS-002/README.md), pela regra da M01: uma fonte declarada por código de diagnóstico. Os 115 hashes anteriores não se movem |
| **Um comando conhecido nunca some: onde fica sem efeito, ganha uso** | respondido no questionário de 2026-10-25, sobre as 14 posições medidas em que um comando conhecido some sem diagnóstico nenhum: *"there are enough resources for a new feature that actually finds use to these specific cases, or fix them to fit the rest of the app instead of throwing them away like 'out-of-scope'. if most of it doesn't fit in a protocol, we should create one for each. the usefulness of a [CMD] must last as far as possible: an issue to be solved must traverse all the current rules to see which one could benefit. if we found one or more places where the rule could fit, or an unexpected use for a command that is invisible after AST/XML/HGML digestion, we must make changes to include it - never exclude."* Cada posição percorre as regras correntes; onde uma serve, o comando entra por ela; onde nenhuma serve, um protocolo próprio. Toma o lugar do *não trabalha* (`note`) de 2026-09-27; o *não sabe* segue `fix`, o `UnknownCommand`. Entra no lote da versão |
| **Um humor dentro de um template não derruba o parse, só no Rust** | respondido no mesmo questionário: *"Fix in the Rust only"*. `/eth/` cujo comando aberto mais interno é um template lança `TypeError` no JS (`parser.js:263`: o nó de template não tem lista de humores), sem documento e sem diagnóstico. O Rust responde com o documento, o JS guarda o lançamento até sair, e os testes do oráculo nomeiam a diferença, como os resíduos de O4. Entra no lote da versão |
| **O registro do trabalho existe, e as duas entradas de demonstração do log de falhas do índice saem** | respondido no mesmo questionário: *"Create the work ledger"* e *"Clear 2 demo misses"*. O `ongoing.json` fica em `.shortcuts/.virtual/`, versionado ao lado do `index.json`; o `misses.jsonl` não é versionado, e guarda só a falha real |
| **Snapshot regenerado: os 115 hashes de `ast`, pelo *template* onde *preset* dizia template** | a O8 de 2026-09-27, *"One ORD, with O10"*, executada pela [`EMS-002/ORD-0014`](../.orders/EMS-002/README.md): o `why` de uma restrição do `templates.json` e a `classNote` do `rules.json` dizem *template*, e o envelope carrega o checksum das duas stores. Nenhum de `xml` ou `hgml`: o diagnóstico e o comentário da fonte vazia que dizem *template* e *mould* não estão em nenhuma fonte declarada. A versão não se move |
| **Snapshot regenerado: o hash de `xml` do L-04 e os 115 de `ast`, pelo `<sceptic>`** | a O10 de 2026-09-27, *"Rename to <sceptic>"*, executada pela [`EMS-002/ORD-0014`](../.orders/EMS-002/README.md): o `SKEP` emite `<sceptic>`, e o L-04 é a única fonte declarada que o escreve; a tabela de composição carrega o nome do elemento, e o envelope carrega o checksum dela, então todo hash de `ast` se move. Nenhum de `hgml`. A versão não se move: ela se move uma vez quando o lote fecha |
| **A versão se move uma vez por lote** | respondido no questionário de 2026-10-25: *"Once per batch"*. As decididas que movem o emitido — as renomeações (O8, O9, O10), `[ref'nome']`, o alarme de inferência profunda, os dois diagnósticos do comando sem efeito, `<part>` e `<if>`, o blend `REV` + `DIST` no mesmo alvo e os resíduos de O4 — entram em ordem, e o número se move uma vez quando o lote fecha, cada dígito pela maior mudança que o lote guarda, pela tabela do [`.changelog`](../.changelog/README.md). A versão move todo hash do snapshot uma vez só, e os bytes do envelope que a [`EMS-002/ORD-0006`](../.orders/EMS-002/README.md) moveu entram nesse movimento |
| **`;;` queima com marca própria, só no Rust (resíduo 1 de O4)** | respondido no mesmo questionário: *"Own mark"*. Entre dois blocos, o `.hgml` escreve a linha `;;` onde o `;` dá a linha em branco, e a queima carrega o que a árvore carrega. O JS guarda a linha em branco até sair, e o teste diferencial nomeia a diferença |
| **Dentro de um literal, só a aspa que o abriu o fecha, também na quebra de linha, só no Rust (resíduo 2 de O4)** | respondido no mesmo questionário: *"Only the quote closes"*. As duas aspas têm a mesma gramática, como a regra do `;` de 2026-09-06; o custo aceito é o apóstrofo sem fechar correr além da linha, até a próxima `'` ou o próximo `]`. O JS guarda a quebra até sair, e o teste diferencial nomeia a diferença |
| **A palavra nua em posição de parâmetro é recusada pelo nome, só no Rust (resíduo 3 de O4)** | respondido no mesmo questionário: *"Refuse, name the word"* — a opção (a) do §3 das [perguntas](../.plan/PERGUNTAS-ABERTAS.md). `[--germinate a,b]` dá `fix` `TemplateParamNotLiteral` com a palavra e a forma entre aspas, ``[--germinate`a`,`b`]``, e a mensagem nomeia a palavra escrita. O JS guarda o `<off>` até sair, e o teste diferencial nomeia a diferença |

## 2026-10-23

| decisão | razão |
|---|---|
| **Os caminhos virtuais abrem a EMS-002, como a `ORD-0001` dela** | respondido no questionário de 2026-10-23: *"EMS-002, ORD-0001"*. A série seguinte já carregava o alvo 100% Rust; a spec é [`EMS-002.pgml`](../.orders/EMS-002/EMS-002.pgml), e a EMS-001 segue esperando no portão da `ORD-0013` |
| **O resolvedor e o índice se constroem em Rust, num crate novo, `glyph-vpath`** | respondido no mesmo questionário: *"Rust, crate nova"* — uma capacidade sem contraparte JS nasce só no Rust, e nada fica para portar depois; o portão no `npm run check` chama o binário |
| **Snapshot regenerado: T-07, T-08 e T-09, cada caso com os próprios stores** | a O5 do [`INTAKE-RUST-LADDER`](../.orders/INTAKE-RUST-LADDER.md), *"Honour each case's opts"*, de 2026-09-27, executada pela [`EMS-002/ORD-0011`](../.orders/EMS-002/README.md): os stores do caso sobre os do repositório, a leitura medida que move só os casos T — os do caso sozinhos moveriam 36, os C e K junto. Os dois ciclos, T-07 e T-08, levam o `TemplateCycle` ao oráculo. O SN-04 recusou os três antes de o snapshot se mover |
| **Snapshot regenerado: 115 hashes de `ast`, nenhum de `xml` ou `hgml`** | a resposta **a** da pergunta 3 do [retorno da EMS-001](../.orders/EMS-001/RETURN.md), de 2026-09-27, executada pela [`EMS-002/ORD-0006`](../.orders/EMS-002/README.md): o JS guarda as regras compiladas ao lado da store, num `WeakMap`, e o `stores.rules` do envelope passa a ser o digest da store sozinha, `a0805b87fcbb2c00`. O SN-04 recusou os 115 antes de o snapshot se mover |
| **Snapshot ampliado: 114 → 115 fontes, nenhum hash movido** | a resposta **a** da pergunta 2 do [retorno da EMS-001](../.orders/EMS-001/RETURN.md), de 2026-09-27, executada pela [`EMS-002/ORD-0005`](../.orders/EMS-002/README.md): a `P-35` é a fonte declarada com caracteres fora do BMP. Os 114 hashes anteriores são idênticos; o SN-03 recusou a fonte nova antes de o snapshot se mover |
| **O `RETURN.md` de uma série é log, e fica fora do `sources:`, como o `CHANGELOG.md`** | respondido no mesmo questionário: *"Log: fica fora"*. Seis dos oito pares do M3 terminavam nele ([`INTAKE-VIRTUAL-PATH.md`](../.orders/INTAKE-VIRTUAL-PATH.md) §19); o `sources:` nasce com os outros dois |

## 2026-10-21

Palavras do Regente trazidas à sessão em 2026-10-21, em resposta às quatro
perguntas que ela fez depois de percorrer o app servido pelo binário.

| decisão | razão |
|---|---|
| **O val da `ORD-0013` está feito, e a `ORD-0013` fecha** | *"já fiz."* A máquina limpa instalou o binário de release, abriu o app e emitiu uma Ordem |
| **A `ORD-0014` tem o aval do Regente: o Explorer abre como app, não como aba de navegador** | *"estou insatisfeito com o fato de ser uma página web! quero meu explorer pronto! >:( garanto aval agora mesmo."* A janela vai pelo `msedge --app`, decidido em 2026-10-15 |
| **Os status do [`ladder.toml`](../.plan/ladder.toml) acompanham o que a EMS-001 entregou** | *"atualize os status."* A escada segue registro da auditoria, e cada módulo diz o estado que o disco mostra |
| **A EMS-002 tem spec redigida, e a página recebe as tabelas do motor uma vez, ao carregar** | *"sim, faça isso."* Substitui o `classify` respondido pelas tabelas JS da página (pergunta 10c do [retorno](../.orders/EMS-001/RETURN.md)), que contradiz o Glyph 100% em Rust |
| **Os templates do usuário chegam ao motor pela opção c da pergunta 11** — o motor guarda as stores da máquina, e uma requisição leva só os templates que diferem, nomeados pelo digest | *"\"c\" me parece mais consistente. siga por essa."* |

## 2026-10-16

Palavras do Regente trazidas à sessão em 2026-10-16 por quem a abriu, em duas
rodadas: os pedidos, e depois as respostas às cinco perguntas que a sessão fez
a partir deles.

| decisão | razão |
|---|---|
| **A tradução para Rust corre numa branch própria; o JS convive, não se aposenta nem se apaga** | *"move Rust project translation to another branch, so to work clean. it's better this way, cause we'll have a simpler method to silently switch from JS to Rust. at this point, the origin/main doesn't matter - branches are for different releases. maybe Glyph will still be useful in JS someday, but now we need to finish the operation queue."* Branches são releases diferentes, e o `origin/main` não pesa |
| **Os ícones novos entram antes da branch, para que ela os herde** | *"the icons are mine, take along and use the new ones (favicon.ico)."* Entraram no `dcd2fc9`, com mensagem própria |
| **O repositório se normaliza nas convenções da Regency** | *"normalize the repo in Regency's conventions."* O escopo e o plano são dele ver antes de executar |
| **Os caminhos virtuais vêm primeiro** | *"start from virtual path."* |
| **A branch da tradução se chama `rust-port`** | *"call the branch `rust-port`."* Ela parte do `main` depois da normalização de base, e o `main` segue como a linha JS, com `rust/` como está |
| **O journal dos hooks, `.shortcuts/.virtual/checkpoints.jsonl`, fica versionado como está** | *"the journal stays. it is not the problem."* A fricção na troca de branch, quando aparece, é registrada como ocorrência medida, e a proposta não reabre |
| **O desnecessário de custo médio se pula, como requisito não funcional** — norma, em [`.constraints/`](../.constraints/README.md), e vale além desta rodada | *"if unnecessary and mid cost, skip it like a nonfunctional requirement."* Aplicada ao resto da normalização, item a item, no [`.plan`](../.plan/README.md), *Adiado por decisão* |
| **Dos caminhos virtuais, as camadas 1 a 4 vêm primeiro — endereçamento, identidade, ordem e offsets —, e as camadas 5 e 6 ficam adiadas pela medição; o código mora na base, em JS, e serve as duas branches** | *"the virtual paths are decided the exact way you asked now."* A sessão perguntou as duas coisas juntas: as camadas, com a medição de [`INTAKE-VIRTUAL-PATH.md`](../.orders/INTAKE-VIRTUAL-PATH.md) §26 (4,8 % de defasagem desde setembro, um evento que o repositório deixou de produzir), e o lugar do código, com a base em JS como primeira opção |
| **A `ORD-0013` segue com o que a sessão mediu e anotou, e a medição se completa antes da escolha** | *"what's wrong with ORD-0013? follow it with the same points you noted here. it was already ratified."* A resposta *A* de 2026-10-15 já era a autorização. Baixar as árvores de `cargo-wix` e `cargo-packager`, e o WiX, o Inno Setup e o NSIS, num projeto de rascunho fora do repositório, está autorizado. A proposta da sessão é o caminho A, `glyph install`, e o núcleo JS na página do navegador, sem node, é a distância que a EMS-002 fecha depois, não defeito desta Ordem |
| **O node fica fora do instalador da `ORD-0013`** — a razão da resposta *A* de 2026-10-15 | *"Node isn't a good idea today, at wet already decorated that EMS-002 will make it all Rust."* A escolha fecha node contra o segundo protocolo, e não dispensa o `[ins]` da spec: todo caminho de instalador é medido contra a régua de três graus antes de um ser escolhido |

## 2026-10-15

Respostas do Regente ao inventário de perguntas abertas levantado em 2026-10-15.
As palavras dele, inteiras, estão em
[`PERGUNTAS-ABERTAS.md`](../.plan/PERGUNTAS-ABERTAS.md) §8, uma entrada por
pergunta; aqui fica a decisão e a razão. O Regente declarou a rodada
**incompleta**: *"i did not finished yet, but i think this is enough material to
go on. i understand that if i created new questions or contradictions, this is
actually good news and an advance of Glyph's project anyway."*

| decisão | razão |
|---|---|
| **Uma aresta entre Ordens é declarada e nomeia a própria categoria: `[ref'nem']` numa ORD avulsa encadeada, `[ref'EMS']` na primeira Ordem de uma série** — os passos 1 a 3 de [`INTAKE-ORDER-COHERENCE.md`](../.orders/INTAKE-ORDER-COHERENCE.md) §4 valem como base; a verificação passa à configuração da EMS; a ausência de referência **deixa de ser `fix`**, e o `fix` passa a ser **metadado que não casa**; todo `fix` daí entra na fila da função **`repair`**, que pede para mover a ORD mal colocada para a EMS correta ou para a pasta NEM | *"the concept of A is solid. i'll take it as base. when starting a loose ORD, from what i'm seeing, no EMS field should appear as `fix` for no references. instead, chained orders may simply reference each another in the same directory, and the `fix` appears when the metadata don't match. this solves loose chained ORDs (going back from later edition to say that a solution was already decided and named: No-Emission/Not-Emitted Orders -> NEM). the reason for this answer: there is already planned that each EMS will carry it's own configuration file. this is already ratified, and the `[CMD]` must follow it. i ratify it as `[ref'nem']`, for common chained loose Orders and `[ref'EMS']` for referencing the file's actual directory EMS configuration. this solves it - any `fix` found here will be enqueued to the `repair` function, which will ask to move each misplaced ORD to it's correct EMS (or to the NEM folder, if required)."* Desenho novo em três pontos: os **dois valores de referência**, a **delegação da verificação à configuração da EMS**, e a **função `repair` como fila** — que hoje não existe; o `repair` do tráfego mostra a diferença e pergunta, e não tem fila. Muda o emitido e o manifesto, então entra como ORD |
| **Nenhuma dependência bloqueante pode existir ao executar uma Ordem** — norma, e vale além do `<invoke>` | *"no blocking dependency may be present when executing an Order - otherwise the Harness may guess or even take blind decisions, leading only to rework."* O `<invoke>` cabe na E1, e exige base: os caminhos de skill ou de ação pré-definida vêm **validados da configuração da EMS**; o que a configuração não resolver, o Explorer devolve como `fix` antes de seguir a especificação da Ordem; e o Explorer carrega skills genéricas próprias para resolver a invocação mais rápido — *"if the EMS has a configuration that set paths to a SKILL.md or a file that comprehend a skill, it must be called. if ending unresolved by EMS's configurations, the Explorer must return a `fix`. … if it's the final output and the `<invoke>` can't execute as scripted, it must return an error before follow the Order specification."* A pergunta que ele mesmo levantou — *"will it go on through the Order or is the `<invoke>` the end of the XML?"* — **ele respondeu nos dois ramos**, o que a fecha: se a Ordem segue, a configuração da EMS tem de carregar os caminhos de skill validados para o que vem depois; se o `<invoke>` é a saída final e não executa como escrito, retorna erro **antes** de seguir a especificação. A ORD constrói as duas regras, não uma escolha entre elas ([`PACKAGE_TARGET.md`](../.sources/PACKAGE_TARGET.md) §10) |
| **O AST JSON expõe posição de diagnóstico: `at` entra no `gaps` e o `serializeAST` o projeta** | *"A, undoubtly. we must consider a future reality where the AST should be read and used as generative context - if considering it source-of-truth isn't enough today. if we may prevent the situation, we solve a newborn problem. if not, we gain another point to an already solid structure. double gain."* Os **114 hashes de `ast` se movem por decisão**, como o `TPL` de 2026-09-27. Fecha a única pergunta marcada [Regent] do [`OPERATOR_TARGET.md`](../.sources/OPERATOR_TARGET.md) §9 |
| **A referência pode sair do pacote: `<needs ref="glyph://…">`, referência tardia, resolvida por quem tem o outro pacote** — e isso **reabre a decisão de escopos aninhados**, que estava adiada por palavra do Regente | *"we must reach B, though C is indeed a good idea. cross-packaging is a feature we know from UX and Software Development experience will be at high demand sooner or later -> sooner, certainly, if the user seek to solve multiple ORDs from different sources at a time. anyway, my answer about the Explorer resolving paths already covers part of it, but it's also more fruitful to verify if an MCP may join the ORD without worry about integration constraints."* A decisão é por **expectativa de demanda, não por medição**: as duas medições que o §16 de [`INTAKE-VIRTUAL-PATH.md`](../.orders/INTAKE-VIRTUAL-PATH.md) exigia em ordem — o braço de comparação do §8 e o terceiro braço do transporte MCP — **não foram feitas**, e a decisão não espera por elas. O enunciado de `EFF-8` e o do D de [`INTAKE-VARIABLES.md`](../.orders/INTAKE-VARIABLES.md) crescem com ela |
| **A `ORD-0013` abre agora, e o instalador leva um segundo protocolo em vez de node** | *"we'll follow through A. at this point, the functional Rust desktop app already is the main goal."* Coerente com o Glyph 100% em Rust; a máquina Windows limpa é do Regente. A medição que o `[ins]` da spec pede corre dentro da Ordem, não antes dela |
| **O `->` nunca existiu e nunca existirá; não ganha reconhecedor** | *"forget about it. when i wrote this, i was simply showing you an example -> compared to another. just that. the symbol `->` never existed and will never do, as `>` needs to press `SHIFT+.` to be typed."* A norma *"construto aposentado vira reconhecedor"* não se aplica: não houve construto. O §10 de [`INTAKE-EFFECTS.md`](../.orders/INTAKE-EFFECTS.md) fecha sem trabalho de motor |
| **O `K8` da `ORD-2026-08-30-01` passa a dizer doze cláusulas, uma a uma, como o [`PACKAGE_TARGET.md`](../.sources/PACKAGE_TARGET.md) §6 já faz** | *"A -> straight to the point. Mastery spares synthesis."* É aritmética, não política: dez e nove contra doze é erro de contagem, e a prosa declara o estado |
| **O `origin` serializa nos dois níveis, com esquema de nome: `root-x` na raiz e `x-item-##` em cada item** — a primeira parte é a raiz relacionada, depois a declaração de item, depois a posição na fila da estrutura lógica; o `root-` genérico de uma seção é primariamente o nome dela | *"the answer is both A and B. a root of a series of items must be clear in it's declaration to avoid confusion as the longer the official XML output, the harder it gets to distinguish subjects from a block to another of a section. so, there must be something like `root-x` and each item also carry its own `x-item-##` <- the first part being the related root, then declaring it is an item and finally it's position in the logic structure's queue. the generic `root-` of a section is primarily its name."* Desenho novo: o inventário oferecia `item`, `root` ou nenhum, e a resposta é um **esquema de nomeação** que os dois carregam. **Move os hashes de `xml`** — e por isso passa pelo [`PACKAGE_TARGET.md`](../.sources/PACKAGE_TARGET.md) e pelo `conformance/`. Destrava a metade barata dos efeitos, o `<effect>` declarativo |
| **O portão da versão dos `[ctx]` entra depois da coerência entre Ordens, e então como `fix`** | *"D, then A. a solution with finesse, must admit, well done!"* O mesmo destino e o mesmo `--check` da aresta declarada: construir o portão antes do grafo é construir duas vezes |
| **A árvore medida é aceita e a janela da `ORD-0014` vai pelo `msedge --app`** | *"for instance the target is Windows. so, as this is an integration question plus minor constraint for us today, we'll follow with A."* Satisfaz o `[onlyif'…','the Regent accepts the measured tree']` da spec: `wry` + `tao` (78 crates, profundidade 12) é *fix* pela régua de três graus de 2026-09-27, e a régua se aplica em vez de ser mudada |
| **Os caminhos B e C do mini-repo saem como não justificados** — se o mini-repo vier, vem pelo caminho A | *"A."* Nada medido justifica B ou C, e opção viva sem medição volta a ser litigada a cada retomada |
| **A tabela de prefixos não entra no motor** | *"B."* São quatro casos num kit de cliente, e o motor legislar sobre nome de prefixo de kit é o motor decidindo o que é do autor do kit |
| **A `ORD-0011` chapada segue estacionada, e reabre só a parte de mapear quando a EMS-001 fechar** | *"i'll follow the recommendation: B now, C when EMS-001 closes."* A vaga da Ordem aberta fica para a `ORD-0013`; mapear não é mover, então o `[nev]` da própria Ordem continua respeitado |
| **A E-06 corre pela base verificada, sem conteúdo do Regente — e não é ratificada como feita: pede inspeção mais próxima** | *"D. this was actually responded in earlier questions, isn't it? anyway, i won't ratify this as done, as this needs a closer inspection. for now, i think you have enough material to go on."* Fica **adiada com a direção dada**, não fechada: a base de `conformance/README.md` §E-06 é o caminho, e o Regente inspeciona antes de assinar. Até lá `K1` não alcança G2 e G3 |
| **O bundle de seis camadas entra na fila como ORD, e o nome se resolve na proposta medida dessa ORD** | *"B."* Mesma forma das quatro do PIN: a ORD abre com a proposta e para no portão do Regente |
| **O PIN declara explicitamente um atributo de um `[CMD]` para não depender de inferência** — e o que é PINado é atributo de um *objeto* declarado, característica de um *sujeito* declarado, ou a fórmula de um *valor* especificado | *"a pinned attribute on a `[CMD]` is a way to declare it explicitly so it may be handled in many different forms without aching about inference effort. for example, if i have a `[rev'filepath.txt']`, and i `[pin-rev]`, it takes the last input and define it as part of each PIN call of the same type."* E: *"what is PINned is an attribute of a declared object, or a characteristic of a declared subject, or ultimately the formula of an specified value. all of this may be written down in the XML for you to digest, but still needs inference to find the whole meaning."* Semântica, não só nome: o `[pin-rev]` toma a **última entrada** do tipo e a fixa para cada chamada PIN do mesmo tipo. A gramática do seletor **vem junto da definição de "item" e "part"** — *"this will come along the \"item\" and \"part\" definition"* —, e as duas chegaram na mesma rodada: o `[part]` com desenho e rótulo-ponteiro, e o "item" com a fronteira. Então `PIN-selection` não espera palavra: é proposta medida na ORD que constrói o PIN, junto da forma de rótulo do `[part]` pela qual ela seleciona |
| **A `EMS.json` carrega a estrutura XSD básica que as ORDs seguem**, e o esquema se desenha junto com o Regente a partir do que já está ratificado e imutável na versão corrente | *"let's build it together. we'll brainstorm and relate to what we already own and is clearly ratified and immutable to the current version. the first thing to mention is that the EMS will have the basic XSD structure for the ORDs to follow. this is useful for when an specific declaration inside an Order is given, the Emission handles its spec instead of the very XML of input or your pure inference. also this helps when trying to figure how to untangle the user input meaning, as the EMS configuration will serve as a map and will hold very low cost to be used: just call where it matches the EMS' XSD pattern pointing to the current ORD being read and proceed the reasoning."* O XSD é o mapa: a Emissão responde pela spec em vez do XML de entrada ou da inferência pura |
| **A sessão de código mede `.scope/generics/` e devolve a lista de comandos e pinos por frequência; o Regente reescreve a `EMS-000` sobre ela** | *"A, and i rewrite to make it fit. this will be quite an artisan handswork."* |
| **`[part]` existe e é um `[cmd]` que fatia `[block]`s, como `[block]`s fatiam `[section]`s** — serve quando uma `[section]` tem um objetivo alcançável de várias maneiras; trata situação específica **descendo até entrada do usuário por booleano ou palavra a palavra**, algo que `[block]` faz mas não está preparado para; cada `[block]` define seu objeto e seus valores, e os `[part]` usam os declarados; o rótulo é **ponteiro** — `[part'dish-ingredients-core']`, `[part'dish-cutlery']`, `[part'house-kitchen-pantry-item-salt']` —, e os itens se declaram separados, `[item-salt]`, `[item-butter]`, podendo morar dentro de uma raiz | *"C, and `[part]` was already in the plans. i did not saw when it gone missing. time to solve it."* O desenho inteiro, com o exemplo em PGML de `[section'dish']`, está em [`INTAKE-EFFECTS.md`](../.orders/INTAKE-EFFECTS.md) §8.2, e as palavras dele em [`PERGUNTAS-ABERTAS.md`](../.plan/PERGUNTAS-ABERTAS.md) §8. **Achado que vem com a resposta:** `[part]` estava nos planos e sumiu sem recusa e sem registro — nada em `.decisions/`, `.changelog/` ou no sótão o aposenta. É desaparecimento silencioso de construto, o que a norma proíbe, então a ORD é **restauração**, não feature nova, e deve dizer onde ele se perdeu |
| **A fronteira da definição de "item" é o que a Ordem oferece de entrada: o motor gera o XSD, e a inferência se apoia nele sobre o conteúdo do XML** | *"there is no way to save inference effort enough to make worthy use of this `[CMD]` … to ease the effort as far as we should, i press on to build scripts that help absorbing the information in a very concise and clearing way … trust the engine's generated XSD and apply its rules to the pure XML content when you first come to follow an ORD. the XSD is mechanical and offers some structure, that in this case, will try to assemble a logic around a subject … as it will be handmade, it may contain errors or contradictions. but hey, \"we are all humans after all\". the frontier of item definition is this. you will always need to rely on what the ORD has to offer as input."* **A fronteira é a resposta, e é deliberada:** não existe contexto que faça esse `[CMD]` se pagar como script, porque a entrada do usuário pode ser qualquer coisa — então a leitura não sai de uma definição de *item* no abstrato, sai do que a Ordem oferece como entrada. Sendo feito à mão, o XSD pode ter erro ou contradição, e isso está aceito: *"some-thing is better than no-thing"*. **Confirmado, com uma ressalva** que ele pediu que fosse conferida, e que é de agente, não ratificada: o XSD só vale **gerado pelo motor, nunca escrito à mão**, e falta um portão onde o XSD confere contra o conteúdo do XML e divergência é `fix`, não `note` — sem ele o XSD vira segunda fonte de verdade ao lado do AST, que é a causa-raiz que este repositório já pagou três vezes. Registro e razão em [`INTAKE-EFFECTS.md`](../.orders/INTAKE-EFFECTS.md) §8.1. Com a fronteira dada, a metade cara dos efeitos não espera mais palavra do Regente: espera a própria medição |
| **O `<schema>` ganha conteúdo: a declaração de seções, blocos, templates, parts e variáveis se reflete nele** — e dali se expande para valor, sujeito, objeto e atributos | *"the declaration of sections, blocks, templates, parts and variables must all reflect inside the `<schema>` definition. this serves as a sketch of how to build the script to better comprehend the situation. through this we may expand it so to fit value, subject, object and its attributes and use other properties yet to be coded. at this time, the current workflow obliges you to infer from zero, but at least you return a somewhat structured XML. the goal is to make the user's XML input very rich so that you may save effort trying to figure it out from nothing -> and, of course, it won't exactly save you, but it's always better to start from sketch than start from nowhere."* **Supera a candidata A**, que recomendava confirmar que o elemento segue vazio e tirá-lo da lista de abertas: o conteúdo está decidido, e o consumidor que a §9 do [`PACKAGE_TARGET.md`](../.sources/PACKAGE_TARGET.md) exigia está nomeado — é o Harness lendo a Ordem, e o XSD da `EMS.json` é a mesma peça pelo outro lado. Comissiona: as cinco declarações chegando ao elemento (`[part]` por restauração), o `xml` e os cinco exemplos de `conformance/` movendo **por decisão**, o `fromXML` lendo de volta, e o portão de que o `<schema>` deriva da árvore e nunca é escrito à mão. Entra como ORD; o que cada item custa está no §5 do `PACKAGE_TARGET.md` |
| **A EMS-002 nasce quando a `ORD-0014` fechar, e a ordem das ORDs sai de uma proposta medida** | *"A."* Duas séries abertas quebrariam a regra de exatamente uma Ordem aberta por vez; os catorze itens do [`.plan`](../.plan/README.md) §5 esperam a `ORD-0013` e a `ORD-0014` |
| **A execução assíncrona passa à EMS-002 e sai da lista de abertas** | *"A."* Economiza no máximo 4 de 14 turnos contra três restrições: não paga reabrir uma série que já tem portão |


## 2026-09-27

| decisão | razão |
|---|---|
| **Standalone é o app servindo cada usuário por si: o que é pessoal mora na máquina dele, nunca no repositório público** | respondido no questionário de 2026-09-27, sobre a pergunta 11 do [retorno](../.orders/EMS-001/RETURN.md): *"the idea of an installer came to solve exactly this problem, as the Glyph Explorer would be located in the final user's machine and everything personal would be stored there. as the repository's public, i don't want to let very customized material in there. the main goal here is to maintain the application as a whole thing that serves its own purpose for each user individually: that's what i meant for \"standalone\" from the beginning. the only templates that should appear after installing are the basic ones for user examples."* O motor Rust responde com as stores da máquina do usuário; o repositório entrega só os templates básicos de exemplo ([`.plan`](../.plan/README.md) §5) |
| **Os caminhos virtuais incorporam a identidade, a ordem e a recuperação** de [`.scope/do-gepeto.md`](../../.scope/do-gepeto.md): `NodeID` estável, manutenção de ordem e índice de recuperação, além do endereçamento, dos offsets, das impressões digitais e do grafo de dependência | respondido no mesmo questionário: *"Incorporate it into §0"*. O desenho em sete camadas está em [`.plan`](../.plan/README.md) §0 |
| **O vocabulário do projeto vive em [`GLOSSARY.md`](../.sources/GLOSSARY.md)** — os termos que ficavam só dentro de Ordens e handoffs, os nomes ratificados e os conceitos ainda não construídos | respondido no mesmo questionário: *"GLOSSARY.md"*. Uma tabela, em §8, fora das entradas de comando que o `build-templates.js` lê |
| **`TPL` é um corpo nomeado e reutilizável com buracos `[ph-]`, não um *mould***; **snapshot regenerado**: 114 hashes de `ast`, nenhum de `xml` ou `hgml` | a correção de 2026-09-24 (*"o glossário troca template por mold, fonte está errada"*), aplicada por *"Apply it, snapshot moves by decision"*. A definição viaja no checksum da store de composição, que todo envelope carrega; por isso só o `ast` se move |
| **As perguntas 2 a 7 e 9 do retorno** | respondidas uma a uma no mesmo questionário, cada resposta sob a sua pergunta no [retorno](../.orders/EMS-001/RETURN.md): **2a**, uma fonte declarada com caractere fora do BMP; **3a**, o JS tira o cache compilado das regras de cima da store, e o envelope passa a hashear só a store; **4b**, JSON num crate próprio; **5c** e **7b**, a leitura das ORDs 0006, 0007 e 0009 fechadas, que ficam como entregues; **6c**, o Rust guarda um registro ao lado do contexto, como o JS; **9a**, a requisição síncrona com que a `ORD-0011` fechou. O trabalho que 2, 3, 4 e 6 pedem está em [`.plan`](../.plan/README.md) §5 |
| **O alvo é o Glyph 100% em Rust — o motor, o núcleo do app e a skill —, trocando o JS aos poucos** | *"go gradually switching JS for Rust. each distinction you find is a step closer to 100% Rust-coded <- this is the goal."*; e, perguntado se isso cobre a skill e o app: *"Yes, eventually everything"*. Substitui, de 2026-09-24, a skill ficar com o motor JS e o app ficar no núcleo JS: o JS sai peça por peça, cada uma quando o Rust passa o oráculo nela, e até lá segue como referência. A EMS-001, aberta, fecha como está escrita, na `ORD-0014`; a direção entra com a EMS-002 (*"Next series carries it"*) |
| **As perguntas 1, 10, 12, 13 e 14 do retorno** | respondidas uma a uma no mesmo questionário, cada resposta sob a sua pergunta: **1c**, a ORD de uma série viaja como pasta, e o zip só atrás de uma flag; **10c**, uma requisição por chamada, e o `classify` respondido pelas tabelas que a página já carrega; **12**, lida como **b** pela frase acima — só o Rust muda; **13b**, o `toXML` quadrático do JS fixado como conhecido em [`.plan`](../.plan/README.md) §3; **14a**, os instrumentos de `glyph-cli/examples/` ficam |
| **PIN é um símbolo que marca uma linha para injetar snippets na saída** — um condicional estrutural do usuário, como um *try-catch* ou um *switch-case* no próprio editor, sem chamar um template | *"a pin is an special symbol that marks a line to inject snippets in the output. did this so the final user may do a \"try-catch\" or something like a \"switch-case\" in the editor itself without calling up a template. pins are mostly structural [CMD] under user-oriented conditionals."* Substitui a marca de roteamento de seção de 2026-09-23 (alvo e modo, nenhum pino chegando ao corpo). Quando a definição de um bloco falha, o Harness segue para o próximo bloco, como o último PIN escreve (*"[pin-if`reason`(...)]"*); um PIN chama a propriedade de um parâmetro declarado em outro comando *"like the CSS selector do"*, por uma ajuda no editor. Desenho: [`INTAKE-PIN-TRAFFIC.md`](../.orders/INTAKE-PIN-TRAFFIC.md) |
| **A EMS existe para tirar a classificação das ORDs: as convenções, as regras e as exceções moram num arquivo só, a *EMS configuration*** | *"instead of creating a folder with ORDs that holds conventions, rules and exceptions, we may separate it into different ORDs and save the classification for the \"configuration file\", which is called the \"EMS configuration\". so, we solve it from the start, without the final user needing to do all the hard work."* |
| **A EMS configuration é um arquivo à parte, `EMS.json`; nela moram o tráfego e o reparo; o PIN se ajuda por tooltip; as ORDs avulsas moram na NEM, e os grupos comuns numa EMS genérica** | respondido no mesmo questionário: *"A separate file"*; o tráfego *"In the EMS configuration, for maintenance purposes. also: if some data goes corrupted, or even if the paths are changed, the solution is to \"repair\" the files under the EMS. and this \"repair\" option relays in the EMS.config destails, for example, the very paths to be readed and written to."*; *"Tooltip on hover"*; e *"Loose folder + generic EMS -> plus, the \"loose folder\" is called NEM, meaning \"Not Emitted\""* — uma pasta NEM, sem número, com numeração própria de ORD, e uma EMS genérica cuja configuração padrão carrega os comandos e os pinos comuns; as Order Matrices de `.scope/generics/` a semeiam |
| **O usuário começa uma EMS ou uma ORD, e tem controle total das duas** | *"the user may choose to start an EMS or an ORD. they also may configure an EMS to create a new ORD, which is simply starting a blank ORD which inherits the configuration destination of its parent EMS. if the user want a loose ORD, it will have their own numbering id in a never-EMS folder"*; uma EMS é *"loaded and edited, as it guards it's own files but also it's own configuration"* — editar uma ORD para outra situação é salvá-la no seu lugar e desfazer, *"so i keep the neutral EMS intact"*; o Explorer mostra o título da EMS, não só o ID (*"Alignment Matrix"*). *"full control, full functionality."* |
| **Os pinos se compartilham pela EMS; uma ORD avulsa é incompleta por natureza** | *"pins are shared through the EMS, which may imply that unrelated ORDs are always some sort of \"incomplete\", as they will naturally lack some exception treatment the EMS gives for free."* |
| **Um caminho que deixa de resolver avisa o usuário, e não bloqueia a emissão** | tráfego em caminhos agora e em fatias quando os caminhos virtuais existirem, e: *"when the pinned path doesn't work anymore, it must warn the user. then, the user may click on it and browse for the new path or read the exact diagnosis about the path […] no contextual/input error is enough to prevent an emission -> only structural ones."* |
| **As regras e a configuração da EMS viajam dentro do `<glyph-package>` de cada ORD**, apontadas pelo arquivo de configuração da EMS | *"always apply rules and configs of EMS inside the ORD's <glyph-package>, which will be firmly pointed in the EMS configuration file. this way, we may check inside [section]s, [block]s, and for real state conservation and no confusion between Orders, the Harness may verify directly from the <glyph-package>'s pointed configs to know exactly what is do-able and what is not."* É o contrato que a O3 do [intake da escada](../.orders/INTAKE-RUST-LADDER.md) nomeava, agora dentro do formato do próprio Glyph; muda o entregável, então passa por [`PACKAGE_TARGET.md`](../.sources/PACKAGE_TARGET.md) |
| **A `ORD-0011` chapada, estacionada, entra no repositório** | *"Bring it into the repo"*, com um nome que não se confunde com a `EMS-001/ORD-0011`: [`.orders/parked/restructure-glyph-repo/`](../.orders/parked/restructure-glyph-repo/) |
| **O `CLAUDE.md` aponta para o vocabulário, e não define nenhum termo** | *"Point to §8 only"*: um fato num lugar só, [`GLOSSARY.md`](../.sources/GLOSSARY.md) §8 |
| **O motor passa a 3.6.9.07** — `frontend`, `rules` e `minor` sobem um cada; o snapshot e o oráculo se movem pelo `engine=` | respondido no questionário de 2026-09-27: *"Move to 3.6.9.07"*, e *"Now, before O5 and O10"*. Os 114 hashes de `xml` e os cinco exemplos e cinco goldens de `conformance/` se movem só pelo atributo, como na 3.5.8.06; o [`CHANGELOG.md`](../../CHANGELOG.md) diz por que cada dígito subiu |
| **O snapshot passa a respeitar os stores de cada caso (O5), e o elemento vira `<sceptic>` (O10)** — os dois como ORDs | respondido no mesmo questionário: *"Honour each case's opts"* — os hashes dos casos T se movem por decisão, e o `TemplateCycle` entra no oráculo; *"Rename to <sceptic>"* — o XML emitido se move, e `<skeptic>` e `[skeptic` continuam lidos como reconhecedores; e *"Queue them as ORDs"*. O vocabulário já se desencontrava: o glossário diz *Sceptic*, e o `vocabulary.js`, de onde sai o elemento, diz *Skeptic* |
| **As renomeações que movem o emitido entram na ORD do `<sceptic>` (O8), e a categoria `molde` vira `frame` (O9)** | respondido no mesmo questionário: *"One ORD, with O10"* — o diagnóstico *"Parâmetro de molde"*, o *preset* dentro do `templates.json` e do `rules.json`, o comentário do XML de fonte vazia, e a chave `glyph.moldes.user.v1` com uma migração única que não perde mould nenhum; e *"frame"* para a categoria de TPL, PH, VAR, PARAM, DEF, SECTION, BLOCK, LOGIC e SKL, na mesma ORD, porque a tabela do vocabulário entra no oráculo |
| **Os três defeitos antigos do [`.plan`](../.plan/README.md) §3 se consertam só no Rust (O4)** | respondido no mesmo questionário: *"Fix them in Rust only"*. O Rust responde certo, o JS guarda o defeito até sair, e o teste diferencial nomeia cada um como diferença conhecida |
| **Uma crate se julga em três graus (O7)** — *note*: profundidade até 4 e até 12 crates, entra vendorizada; *ask*: profundidade 5–6 ou 13–40 crates, entra só com ADR assinada pelo Regente; *fix*: profundidade 7 ou mais, ou mais de 40 crates, recusada | respondido no mesmo questionário: *"Graded fix/ask/note"*. O `lsp-server` (19 crates, profundidade 5) é *ask*; `wry` + `tao` (78, profundidade 12) é *fix*, então a janela da `ORD-0014` vai pelo `msedge --app` |
| **O arquivo de configuração da EMS é `EMS.json`; o reparo mostra a diferença e pergunta antes de escrever; a NEM mora em `.orders/NEM/`, ao lado das pastas das EMS** | respondido no mesmo questionário: *"JSON - but so it is just \"EMS.json\" -> no need to say it is a \".config\""*; *"Shows the diff, asks first"*; *".orders/NEM/ beside the EMS folders"*, no repositório e no Glyph Explorer, as ORDs avulsas numeradas `ORD-####` dentro dela |
| **[`PROMOTION_BOUNDARY.md`](../.sources/PROMOTION_BOUNDARY.md) §2 é norma F0** — domínio se descreve mecanicamente, promoção só onde a tabela de composição decide, síntese se recusa | respondido no mesmo questionário: *"Ratify §2 as written"*; assinado no §5 dele |
| **O blend `REV` + `DIST` só funde no mesmo alvo** | respondido no mesmo questionário: *"Only on the same target"*. Hoje o `scope: "sameTarget"` não confere o alvo, e `[rev'x'],[dist'y']` também funde; conferir move o que o motor emite, então entra como ORD ([`.plan`](../.plan/README.md) §5) |
| **O grafo de links ganha um portão** | respondido no mesmo questionário: *"Add it"* — todo link interno de `.guidelines`, do `README` e do `CLAUDE.md` resolve, e todo documento fora do sótão fica a até dois links de `.shortcuts`; no `npm run check`, visto falhando antes de contar |
| **O `GLOSSARY.md` arquiva pelo motor: os 16 que exigem operando saem do §2, *primitivos*, para o §1, *operadores*** — `CTX` `TGT` `SPEC` `EX` `RWK` `IMPR` `REV` `SKEP` `DIST` `REF` `SEEAL` `NT` `EXC` `LIM` `RSN` `REQ` | respondido no mesmo questionário, sobre a pergunta 7 de [`PERGUNTAS-ABERTAS.md`](../.plan/PERGUNTAS-ABERTAS.md): *"(c) Some were reassigned on purpose"*, e, perguntado quais, *"Não lembro: mova todos (a)"*. Nenhuma definição mudou, então nenhum hash se move |
| **Uma referência a um nome ligado se escreve `[ref'nome']`** | respondido no mesmo questionário: *"[ref'nome']"*. Reusa o `REF`; fora da cerca `[logic]`, um nome que não resolve passa a disparar `<needs var>`. Muda o emitido, então entra como ORD |
| **Um composto de profundidade 5 ou mais sem operando pergunta (`ask`)** | respondido no mesmo questionário: *"ask"* — o alarme de inferência profunda vira casa vazia, `<needs>`. Muda o emitido, então entra como ORD |
| **Um comando sem efeito ganha dois diagnósticos: *não trabalha* e *não sabe*** | respondido no mesmo questionário, sobre o filtro do plano, na leitura que a sessão propôs: *"Sim: dois diagnósticos"* — *não trabalha*, um comando conhecido sem efeito na posição em que está, é `note`; *não sabe*, fora do vocabulário, segue `fix`. Entra como ORD |
| **As duas propostas do rascunho do XML entram: `[pt'1.1'` → `<part n="1.1">` e `[if'cond'` → `<if cond="…">`** | respondido no mesmo questionário: *"As duas, como ORD"*. Mudam o entregável, então passam pelo [`PACKAGE_TARGET.md`](../.sources/PACKAGE_TARGET.md) e pelo `conformance/`, com o `fromXML` lendo as duas formas no mesmo passo |
| **A EMS genérica é a `EMS-000`, com o título *Generic*** | respondido no mesmo questionário: *"EMS-000, título \"Generic\""*; a sexta fonte de conformidade, do Regente, fica para depois: *"Depois"* |
| **O PIN tem três formas, `pin-if`, `pin-else` e `pin-case`; o primeiro parâmetro do `pin-if` é o apelido da validação** | respondido no mesmo questionário: *"usei apenas para indicar que o PGML continua. neste caso, o [ph-reason``] que ocupa o primeiro parâmetro é o apelido da validação, que ocorre ainda dentro do [pin-if]."*; *"pin-else e pin-case"*; o seletor por tipo, com id opcional: *"Tipo, e id opcional"* |
| **A spec de uma EMS guarda as ORDs; a `EMS.json` guarda as regras** | respondido no mesmo questionário: *"Spec: as ORDs; JSON: as regras"* — a spec, a direção e uma seção por ORD (`tgt`, `val`); a `EMS.json`, as convenções, as regras, as exceções, os pinos e o tráfego, e é ela que entra no `<glyph-package>` de cada ORD |
| **O reparo pode reescrever tudo o que o tráfego declara, a fonte inclusive — sempre mostrando a diferença e perguntando antes** | respondido no mesmo questionário: *"Tudo que o tráfego declara"* |
| **O que resta de construção se resolve por proposta medida, na ORD que constrói** — os nomes canônicos e a valência do PIN, a gramática do seletor, o esquema da `EMS.json`, o conteúdo inicial da `EMS-000` | respondido no mesmo questionário: *"Proposta medida em cada ORD"*; cada ORD abre com a proposta e para no portão até o Regente assinar |

## 2026-09-26

| decisão | razão |
|---|---|
| **Pela ponte, `parse` responde a contagem de comandos da árvore** ao lado do envelope — no `glyph-protocol.js` primeiro, depois no Rust | respondido no questionário de 2026-09-26: *"b. protocol answers count"* (pergunta 15 do [retorno](../.orders/EMS-001/RETURN.md)). O envelope para em `LIMITS.astDepth`, e a árvore que a ponte reconstrói dele para junto: a linha de status contava 200 comandos onde o JS conta 8 000, 2 000 e 400. `protocol.json` é escrito de novo por esta decisão |
| **A linha de status do `glyph-ui.js` lê a contagem que o resultado do `parse` traz**, e percorre a árvore quando ele não traz nenhuma | respondido no mesmo questionário: *"One line in glyph-ui.js"*. É a leitura assinada do alvo da `ORD-0011`, *"glyph-ui.js changes only at its transport"*: o caminho JS não traz contagem e continua byte a byte igual. A outra via, nós de enchimento na árvore reconstruída, poria nela o que a fonte nunca teve |
| **O `--bundle` lê `SOURCE_DATE_EPOCH`, e o horário do zip é UTC** — nos dois motores, o JS primeiro | respondido no questionário de 2026-09-26: *"SOURCE_DATE_EPOCH, UTC"* (pergunta 16 do retorno). O `emitted` do manifesto e o horário MS-DOS do zip vêm do relógio, e o zip o lia em hora local, uma zona que o `std` do Rust não lê sem crate de fora. Com a variável, o momento é dela, e a paridade da `ORD-0012` se mede byte a byte |
| **A tag `conformance-v0` é criada no clone local**, e o push fica com o Regente | respondido no mesmo questionário: *"Create it, don't push"*. O proxy da sessão na nuvem recusou o push da tag |

## 2026-09-25

| decisão | razão |
|---|---|
| **O protocolo da EMS-001 é B**: o motor responde em stdio, uma requisição JSON por linha e uma resposta por linha; o `serve-dev.js`, que serve a página, o lança e repassa `POST /engine` a ele | respondido no questionário de 2026-09-25: *"B"*, contra a proposta A da sessão. As duas opções foram medidas sobre as 114 fontes, do node e de uma página: as duas respondem os bytes do JS e não trazem crate; B tem 16 linhas a menos e o salto do relay custa de 0,1 a 0,3 ms por chamada. O app instalado (`ORD-0013`) leva node ou um segundo protocolo. Medição e ADR: [retorno da EMS-001](../.orders/EMS-001/RETURN.md) |
| **Os caminhos virtuais entram no motor**, em `.guidelines/.shortcuts/.virtual/`, e vão para o topo do plano | *"quero que seja feito um sistema que implemente \".guidelines/.shortcuts/.virtual/\""*; em 2026-09-26: *"ponha no topo da lista"*. O desenho e as medições que vêm antes do código: [`.plan`](../.plan/README.md) §0 |
| **"Degraus" são as ORDs da EMS-001** | respondido no mesmo questionário: *"As ORDs da EMS-001"*. A fila segue da `ORD-0010` em diante, uma aberta por vez; a escada continua revogada |

## 2026-09-24

Respostas do Regente à auditoria da escada Rust
([`INTAKE-RUST-LADDER.md`](../.orders/INTAKE-RUST-LADDER.md) §8).

| decisão | razão |
|---|---|
| **O Glyph migra para Rust**, e o port aceita crates de terceiros | *"aceite mesmo assim. é o preço para o release de próximo nível."* A migração estava decidida desde 2026-09-23 fora deste repositório (R-01); aqui ela ganha o custo aceito. O que o vendoring compra e o que não compra está no intake, §9 |
| **O app de navegador existe: é o MVP** | *"o app de navegador deve existir porque é um MVP. ainda assim, há o que ser feito em Rust."* O navegador fica com o núcleo JS; o que se faz em Rust é o motor como processo próprio, que o app alcança por HTTP (EMS-001) |
| **A skill fica com o que já existe**, ao lado do app de navegador | *"a skill fica para o que já existe, ao lado do app de navegador."* Ela continua entregando o motor JS legível; a migração não a redefine |
| **As stores viajam como um objeto de contexto**, no JS, antes do port | *"se for necessário, sim - se for eficiente, melhor ainda."* A razão, medida: pelas chaves soltas, uma chamada que traz os próprios templates ainda recebe as regras globais do processo, então dois pacotes num processo se contaminam; o contexto responde pelas três stores ou por nenhuma. Custo medido: zero |
| **EMS, ORD e PIN são conceitos interativos da solução**, e tendem a crescer | *"sem problemas por enquanto. mapeie propostas e siga com o que já temos."* O registro precisa aceitar conceito novo sem reforma |
| **Os módulos 18 a 24 ficam no escopo** | *"estamos construindo Glyph, não é?"* |
| **Uma ADR vale quando o Regente assina** | *"as ADRs dependem da assinatura do RGN. uma vez confirmadas, ok. a decisão do RGN sobrepõe o andamento da arquitetura, mas não significa que o Regente vai pessoalmente escrever e modificar uma a uma"*. O papel dono redige e propõe; o Regente assina. *"alterar ADRs custa uma seção de questionário"* — o custo é parte da norma |
| **Dependência se mede pela profundidade transitiva, não pela autoria; a base se vendoriza** | *"vendoring é uma ideia essencial. sigamos assim. minha visão sobre código autoral é sobre emprestar excessivamente funções de terceiros e até \"quarteiros\" e \"quinteiros\", tal qual Python, porque isso gera peso desnecessário de build e arrumar bugs internos leva dias. mas no nosso caso, é apenas para a base que não precisamos reinventar"*. Toda crate passa pelo filtro medido antes de entrar (árvore, profundidade, peso de build — [`INTAKE-RUST-LADDER.md`](../.orders/INTAKE-RUST-LADDER.md) §9), e a que entra vem vendorizada |
| **Os seis nomes do que se chamava "template"**: o macro da linguagem continua `template`; os formulários do app são `mould` (a grafia segue o en-EU do lock T13); os PRESETS são `sample`; as Ordens genéricas são `Order Matrix`; os trechos do editor são `snippets`; o layout de renderização é `layout` | *"ok, então os nomes são template->template, formulários do app -> mold, presets -> sample, Ordens genéricas -> Order Matrix (que nome dahora), trechos prontos -> snippets, layout de renderização -> layout"*. Medição e citações: [`INTAKE-RUST-LADDER.md`](../.orders/INTAKE-RUST-LADDER.md) §11 |
| **Termos técnicos e teóricos se firmam em inglês** — também na interface em português | *"é melhor firmar os termos técnicos e teóricos em inglês"*. Por isso `mould` e não "molde", `layout` e não "leiaute" |
| **Duas fontes estavam erradas**: o glossário chamava o template de *mould*, e a nota do `templates.json` o chamava de *preset* | *"o glossário troca template por mold, fonte está errada. o JSON chama template de preset, fonte errada também."* *mould* pertence aos formulários do app; `preset` sai do vocabulário |
| **"modelo" deixa de nomear o template** e fica livre para o modelo de IA | *"modelo não sei se bate em template, mas deve mudar por causa do Modelo de IA."* Medido antes de trocar: na interface, todo `modelo` era o template ou o modelo de IA, nenhum terceiro |
| **A grafia é en-EU: `mould`, não `mold`** | *"ei, ei, \"mould\" está mesmo correto? não significa \"mofo\"? se mold e mould são realmente a mesma coisa, então o correto é \"mould\" e eu suspeitei da escolha à toa"*. `mould` é a grafia britânica de `mold`, e as duas carregam os dois sentidos, a fôrma e o fungo — nenhuma desambigua a outra. A convenção já estava decidida: o lock T13 da `ORD-2026-08-30-01`, *"en-EU across the system, always"*, com o escopo *"artefacts in en-EU, interface stays pt-BR"*. Medição e resíduos: [`INTAKE-RUST-LADDER.md`](../.orders/INTAKE-RUST-LADDER.md) §12 |
| **O Rust é um app pequeno que come o território do JS, não uma migração em lockstep** | *"cara… não é só criar um app com instalador? a gente precisa focar no funcional […] vamos focar da seguinte maneira: um app pequeno, contido e limitado. serve pra substituir o Glyph de navegador? se não, vamos o alimentando com features pouco a pouco, até que ele supere o motor em JS"*; ratificado: *"concordo plenamente"*. O motor é um processo próprio, o visual é o app de navegador, WASM sai, a janela vem por último. Comissionado pela spec da série, [`EMS-001.pgml`](../.orders/EMS-001/EMS-001.pgml), com as razões em [`BRIEFING-2026-09-24.md`](../.orders/BRIEFING-2026-09-24.md) |
| **Snapshot ampliado**: 102 → 114 fontes, nenhum hash movido | doze fontes declaradas, uma por código de diagnóstico que nenhuma fonte declarada alcançava (M01, autorizado); oito desses códigos não tinham teste nenhum. Os 102 hashes anteriores são idênticos |
| **As Ordens vivem em séries: `.orders/EMS-###/ORD-####/`**, e a contagem de ORD reinicia em cada série | *"a series of ORDs are stored (and the number resets) in a folder called EMS, which holds it's own spec that talks to the Guidelines -> so, it have it's own constraints, counters, exceptions, ADR and DC mods and how to proceed even after"*. A pasta de uma ORD guarda o pacote: o XML é a Ordem, e o `.pgml`, o `.json`, o `.hgml` e o manifesto a deixam validar a si mesma. Responde ao `I_B1`, o esquema de ID e a casa das Ordens. O layout está construído desde 2026-09-25: numa série, o `--bundle` escreve a ORD como a pasta `ORD-####/` e o plugin a acha por `EMS-###/ORD-####` ([retorno](../.orders/EMS-001/RETURN.md)) |
| **Uma série cresce como fila, não como versão** | *"should we make it a new version? or create a queue of ORDs? i think the second one is better."* Uma ORD abre quando fecham as ORDs de que ela depende, e o número dela é o seu lugar na fila; a versão fica para emendar uma Ordem aberta. A execução assíncrona foi pedida medida (*"must measure it all"*): a medição e a proposta estão na seção `queue` da spec da EMS-001 |
| **O trabalho de 2026-09-24 entra no repositório**: os seis passos do briefing, e o plugin | *"enqueue commits. we need to do it right now, as things may alter a lot in no time from here."* `82befb4` a `c243aca`, e `4a907e3`; `npm run check` verde em cada um, rodado sobre a árvore do próprio commit |
| **A `ORD-0011` fica estacionada** | respondido no questionário de 2026-09-24: *"Park it"*. Ela reestrutura o repositório lendo `_ORBITAL`, que só existe nesta máquina; continua emitida, sai da vaga da Ordem aberta, e reabre aqui quando o Regente chamar. A vaga passa à EMS-001 |
| **O Regente assina tudo o que a spec da EMS-001 revoga** | respondido no mesmo questionário: *"Sign all"*. A escada deixa de ser a ordem de trabalho e `ladder.toml` fica como registro da auditoria; saem M11d (o lockstep), M11b e o crate `glyph-wasm`, M22 e o Tauri, a aposentadoria do motor JS; e, da `ORD-0011`, a escada como plano com o `ladder.py`, o limite de zero dependências e as linhas que poriam `ladder.toml`, `ladder.py` e `audit_corpus.py` nos eixos. A lista inteira está na seção `revoked` da spec |
| **A primeira sessão na nuvem: o layout, depois a EMS-001** | respondido no mesmo questionário: *"Layout, then Rust"*. A sessão constrói `.orders/EMS-###/ORD-####/` e ensina a série ao `--bundle` e ao plugin, e então corre a fila da `ORD-0001` em diante até onde o orçamento for, um commit verde por ORD. O que ela ouve está em [`HANDOFF-2026-09-24.pgml`](../.orders/HANDOFF-2026-09-24.pgml) |

## 2026-09-06

| decisão | razão |
|---|---|
| **A prosa declara o estado, nunca a correção** | *"você adiciona um 'não é mais A, agora é B', quando na verdade o texto que dizia 'isto é A' deve simplesmente tornar-se 'isto é B' — para não acumular micro-correções e gerar resíduo, coisa que o modelo vai inferir e descartar por não auxiliar no estado final da resposta, que é o contexto em si"* |
| **A skill vive em `.claude/skills/glyph-markup/`** | a pasta que o harness lê e a pasta que se publica passam a ser uma só. A causa-raiz mais repetida deste repositório é uma decisão que não chegou às outras cópias, e a skill instalada foi onde ela custou mais caro |
| **`XML_REFERENCE.md` ganha portão de versão** | as tabelas eram provadas pela suíte e o `engine="…"` dentro dos exemplos não era. Ficou em `2.4.5.01` por duas releases, no único lugar de onde se copia |
| **O ponto na frente do nome marca caminho de baixo nível** | lido pelo harness, não por quem abre o repositório para ver o que o projeto faz. `ORDERS/` → `.orders/` e `history/` → `.history/`. A raiz fica com as portas de entrada |
| **`.orders` é eixo próprio**, não cabe em `.plan` nem em `.decisions` | os dois teriam de quebrar a própria regra: `.plan` apaga o que fecha, e uma Ordem fechada é o contrato do que foi entregue; `.decisions` é append-only sem estado, e exatamente uma Ordem fica aberta por vez |
| **`.history` não é eixo** | eixo responde a uma pergunta de quem retoma o trabalho; o sótão não responde a nenhuma. Existe para que remover não seja apagar |
| **`GLOSSARY.md` §6 e `XML_REFERENCE.md` §9 vão para o sótão** | eram 138 linhas narrando o que foi fechado, dentro das duas referências que a skill carrega inteiras a cada sessão — §6 sozinho era 20% do glossário. A numeração `§6.x` foi mantida no sótão, então os apontadores do motor resolvem |
| **Snapshot regenerado**: 102 hashes de AST | a `note` de `req-deny` em `rules.json` narrava a própria correção e viaja no envelope de toda projeção. Reescrita para declarar o estado; o snapshot moveu por **decisão**, não para ficar verde. `xml` e `hgml` não se moveram |

## 2026-09-05

| decisão | razão |
|---|---|
| **`,` carrega ordem.** `GLOSSARY.md` §0.1 perdeu *"sem ordem entre eles"* | *"antigamente eu dizia que não havia diferença na ordem. isso se provou ineficaz."* A razão generaliza: **o que se faz é declarado antes do sujeito** — *red ball*, *thin air*. Então `[simp'X'],[core]` é "simplifique X e trate como núcleo" e `[core],[simp'X']` é "em núcleo, simplifique X" |
| **`<holds>` ganha elemento próprio**, não atributo nem reuso de `<chain>` | cadeia significa "aplicados ao mesmo operando"; conjunção significa "valem juntos". Fundir as duas seria o defeito sendo consertado, por outra porta |
| **O modelo semântico inteiro entra** — nome ligado a valor, não só o papel | *"Sim, e também ligar nome a valor"* |
| **A `<section>` de cabeçalho é irmã do `<schema/>`** | *"reutilizar algo já construído para implementar coisa nova é a base da evolução Darwiniana"* |
| **Servir o app é o futuro; abrir custa 1 clique, no máximo 2** | *"se uma evolução de arquitetura depende de servir o app, é o futuro - sem menos"* |
| **Sem worktrees.** Trabalhar direto no repositório | pedido explícito |
| **"Autor da Ordem"** é quem escreve a fonte | o motor existe para trocar a inferência dele por re-ferência |
| **`.guidelines` guarda atalhos de pensamento**, em seis eixos | reduzir síntese conforme a carga do projeto cresce; ao retomar, decifrar só o passo anterior, o atual e o próximo |

## Anteriores, ainda em vigor

| decisão | razão |
|---|---|
| **`[res]` é checkpoint nomeado**, não rebobinagem | rebobinar exigiria o documento carregar histórico de estados aplicados — isso é estado e tempo, e acabaria com "declarado, nunca aplicado" |
| **A parte legível é o `.pgml`, não o XML** | *"análise humana de xml é cirurgia de código"* |
| **`glyph-package` é raiz única**, sem forma condicional | um consumidor não pode ter de ramificar na forma do documento antes de conseguir lê-lo |
| **`<invoke>` significa *função*** para o modelo que recebe o documento | um comando é uma função; o documento declara a leitura dela e não a executa |
| **Zero dependências no lado JS** — o motor, a skill e o app de navegador | é propriedade do repositório, não acidente: a skill roda com `node` e nada mais, o app abre sem build. No Rust vale o critério da profundidade transitiva (2026-09-24) |
| **O golden deriva da especificação**, nunca de uma implementação | lock T5 |

## Decisões que um agente tomou e o Regente ainda não ratificou

Nenhuma espera o Regente.
