# Intake — the PIN selector and its tooltip: the measured proposal

> **Not an order.** Step 7 of the trail to the final Explorer ([`.plan`](../.plan/README.md)
> §5), inside the frontend batch as `EMS-004/ORD-0007` (FE-1 b, 2026-12-09;
> [`EMS-004/`](EMS-004/README.md)). The design is the Regent's, in
> [`INTAKE-PIN-TRAFFIC.md`](INTAKE-PIN-TRAFFIC.md) §1 and §5; the vocabulary it selects with
> is built (`EMS-002/ORD-0044`), and so are the `[part]` it selects through
> (`EMS-002/ORD-0033`) and the item scheme (`EMS-002/ORD-0043`). The Regent answered §4 on
> 2026-12-10 (§5) and the two questions §5 left the same day (§7); none holds the Order. Measured at `3e656c0`, engine
> 4.7.10.09, every probe read by both engines, `scripts/glyph-cli.js` and the `glyph` binary
> built from this tree, with the same bytes.

## 1. What the design asks of the selector

| | the Regent's words, and where |
|---|---|
| selection by type | a PIN calls the property of a parameter declared inside another command by the command's **type**, the way a CSS selector applies to every matching element (§1) |
| the optional id | an element may carry an **optional id** for when the type is not enough (§1) |
| the tooltip | the editor shows the match in a tooltip on hover (§1) |
| the last input | `[pin-rev]` takes the **last input** of that type and fixes it for every PIN call of the same type (§5) |
| what is pinned | an attribute of a declared *object*, a characteristic of a declared *subject*, or the formula of a specified *value* (§5) |
| through the `[part]` | the grammar of the type selector comes along with *item* and *part* (§5); `[part]` slices a block, its first literal its name, `name` and `binds` (P1 a, P2 a) |
| `pin_off` | the icon of a PIN that does not apply (PN-1 a, 2026-12-09) |
| more than one type | the selector decides whether a PIN pins more than one type (PN-3 a, 2026-12-09) |

## 2. What the engine reads today

| written | emitted | what it means today |
|---|---|---|
| `[rev'a.txt'][pin-rev]` | `<pin type="rev"/>` | the type; nothing says which `<review>` it pins |
| `[block'b'[part'core'[rev'x.txt']][part'side'[rev'y.txt']][pin-rev'core']]` | `<pin type="rev">` holding `<user-input ref="core">core</user-input>` | the literal already resolves to the part `core` by the binding rule every literal follows: the AST carries `ref="core"`, and the plane draws a *reference* connector from it to the part (`scripts/glyph-graph.js:130`) |
| `[block'b'[part'core'[rev'x.txt']][pin-rev'nope']]` | `<pin type="rev">` holding `<user-input>nope</user-input>` | a name that binds nothing: no `ref`, and no diagnostic |
| `[pin-rev#core]` | `<pin type="rev">` holding `<off>#core</off>` | `#` is no selector: the run reads as text set aside |
| `[pin-rev,fmt]` | `<pin>` holding `<chain>`, `origin="root-review"` and `origin="review-item-01"` | the chain PN-3 a keeps, with the item scheme's origins on it |
| `[pin]` | `<pin/>` | asks nothing: PN-2 a, `ask PinWithoutForm`, is decided and not built |
| `[block'b'[part'h0','h1','h2']]` | `<part name="h0">` holding `<user-input>h1</user-input>` and `<user-input>h2</user-input>` | a level past the name binds nothing, so no literal resolves to it (P5 a) |

**What resolves the match: nothing.** No engine computes which element a PIN pins: neither
the last `[rev` before it, nor the `[rev` inside the part its literal names. The `ref` of the
second row is the general binding rule, which knows nothing of the type.

**The tooltip today.** The source editor's highlighter writes the gloss of a command into the
native `title` of its span (`scripts/glyph-ui.js:142`); there is no other hover on the page,
none on the plane, and none in the VS Code extension. `glyph-lsp` is a stub with no hover.
After F3 the page computes nothing of its own, so whatever the tooltip shows is a call the
relay answers.

**The icons.** `pin_on` and `pin_off` are both unnamed in the icon table
(`rust/crates/glyph-icons/tests/set.rs:32`): PN-1 a, `PIN` takes `pin_on`, is decided and not
built.

**What any answer costs.** No declared source of the snapshot, no case of `conformance/`, no
generic of the Regent's and no Order writes `[pin` (§7 of the traffic intake; the six probes
`PN-01` to `PN-06` of the suite do). No `xml` or `hgml` hash of the snapshot moves under any
answer below; an answer that changes the expansions store moves every `ast` hash with its
checksum, by decision, as `ORD-0044` did.

## 3. Where the selector sits in the batch

The Order depends on `ORD-0005`, the EMS surface, by the queue of `EMS-004`, and stands on
these questions besides. The Rust is where features enter whole (ST-5, 2026-12-09), and by
the time the Order opens the page reads the engine only through the relay (F3), so the match
is one call of `glyph-protocol`, held by tests of its own: the JS engine has nothing to answer
it with, and the oracle has no JS side to compare.

## 4. The questions

**PS-1. How the selector is written.**
- a. **the literal after the type names a binding**, and the PIN pins that type inside it:
  `[pin-rev'core']` pins the `[rev` inside the part `core`. It is what the engine already
  parses, `ref` included; the optional id of §1 is the name the element already binds — a
  part's, a block's, a section's or a placeholder's — and no new syntax enters
- b. a mark of its own for the id, `[pin-rev#core]`, which today reads as `<off>`, so the
  lexer changes in both directions and every way back learns it
- c. a, and an `id` any command may carry, for an element that binds no name

**PS-2. A PIN with a type and no selector, `[pin-rev]`.**
- a. **the last input of that type before the PIN, in the order of the source**, across the
  whole package, as §5 words it; the match is one element
- b. the last one inside the block that holds the PIN, and the package's last when no block
  holds it
- c. every element of that type, as a CSS selector does (§1), and the last input only
  decides the value when they differ

**PS-3. A selector that matches nothing** — `[pin-rev'nope']`, or a part that holds no
`[rev`.
- a. **it asks, `ask PinMatchesNothing`, with a `<needs>` for the match**, and the plane and
  the tooltip show it on `pin_off` (PN-1 a): a PIN that applies nowhere pins nothing, as a PIN
  with no form asks (PN-2 a)
- b. a `note`, and `pin_off`
- c. nothing is said; `pin_off` only

**PS-4. A selector that matches more than one** — a part holding two `[rev`.
- a. **the last of them inside the part**, by the same rule as PS-2 a
- b. all of them
- c. it asks which, `ask PinMatchesMany`

**PS-5. More than one type**, which PN-3 a left to this Order.
- a. **one type per PIN**: `[pin-rev,fmt]` stays the chain it is, and since it names neither
  a form nor one type it asks `PinWithoutForm` once PN-2 a is built; two types are two PINs
- b. the chain pins each of its types, every match by PS-2

**PS-6. Selecting through the levels of a part**, `[part'h0','h1','h2']`.
- a. **by the part's name only**: the levels bind nothing until the item scheme resolves
  labels (P5 a), and this Order does not make them bind
- b. each level binds too, so `[pin-rev'h1']` resolves, and the `ast` of every part with
  levels moves

**PS-7. What the match writes in the emitted.**
- a. **nothing new**: the XML stays as §2 shows it, and the match is computed by a call the
  relay answers, for the tooltip and the plane; no hash moves
- b. `<pin>` carries the match, the `origin` or the `name` of each matched element, so a
  reader of the XML sees it without the engine; the `xml` hash of any source with a PIN moves

**PS-8. Where the tooltip shows.**
- a. **the source editor's hover on a `[pin-` span and the plane's hover on a PIN tile**, both
  answered by one relay call, `pinMatches`, the matched elements highlighted on the plane
- b. the source editor only
- c. a, and the VS Code extension through `glyph-lsp`, which grows its first capability

**PS-9. Where PN-1 a and PN-2 a are built**, decided on 2026-12-09 and in no Order yet.
- a. **in this Order, as its first commits**: `pin_on` is the icon the selector sets beside
  `pin_off`, and PS-3 a and PS-5 a read the `ask` PN-2 a adds; the Rust only, named as a known
  difference in the testkit, as CL-2 b
- b. in an Order of their own in `EMS-002`, now, before the batch closes, in both engines
  as `ORD-0044` was built

**The session's recommendation:** PS-1 a, PS-2 a, PS-3 a, PS-4 a, PS-5 a, PS-6 a, PS-7 a,
PS-8 a, PS-9 a.
- **PS-1 a** adds no syntax: the engine already resolves the name, and the plane already
  draws the connector.
- **PS-2 a** is the Regent's own wording of §5; **PS-4 a** is the same rule inside a part, so
  one rule answers both.
- **PS-3 a** follows the rule PN-2 a set for a PIN that pins nothing, and gives `pin_off` the
  meaning PN-1 a reserved for it.
- **PS-5 a** and **PS-6 a** keep the grammar at one type and one name until a source needs
  more; neither forecloses the other answer later.
- **PS-7 a** moves no hash and keeps the batch in the interface, where FE-1 put it; **PS-8 a**
  is the hover §1 asks for, on the two surfaces the Explorer has, and the extension reopens
  when the batch closes (2026-11-11).
- **PS-9 a** puts the two decided points where they are read, with no Order of their own in a
  series the batch does not touch.

## 5. The answers — 2026-12-10

In [`.decisions/`](../.decisions/README.md), round of 2026-12-10.

| | answer | what the Order builds |
|---|---|---|
| PS-1 | c | the literal after the type names a binding, as `[pin-rev'core']` reads today, and any command may carry an `id` for an element that binds no name |
| PS-2 | a, and c before the type is cast | `[pin-rev]` pins the last `[rev` before it in the source; where no `[rev` stands before the PIN, it pins every `[rev` of the package |
| PS-3 | a | a selector that matches nothing asks, `ask PinMatchesNothing`, with a `<needs>`, on `pin_off` |
| PS-4 | a, with an id or a limit | the last match inside the part, and the PIN may name an id or a limit — the last block, the last section — to choose another; with no id and no limit it is a |
| PS-5 | b | a chain pins each of its types, so `[pin-rev,fmt]` reaches every `[fmt[rev]]`; the user is told so, where the PIN is written |
| PS-6 | — | a level is not selectable; a level that has a name may be called from outside its part, as a TypeScript `export` at the end of a file is; how it gets its name is PX-1, answered in §7 |
| PS-7 | — | a PIN is a *remember this happened*, triggered when its command or its case is called (`[pin-part'x']`); it does not always write the meaning, and it helps the model map what is linked to where; what the emitted carries is PX-2, answered in §7 |
| PS-8 | c | the hover on a `[pin-` span in the source editor and on a PIN tile on the plane, one relay call, and the VS Code extension through `glyph-lsp` |
| PS-9 | a | `pin_on` and `ask PinWithoutForm` are the Order's first commits, the Rust only, a known difference in the testkit |

The session had recommended PS-1 a, PS-5 a and PS-8 a.

## 6. What the answers of §5 leave — 2026-12-10

**PX-1. How a level gets its name** (PS-6). A level is a literal, `[part'h0','h1','h2']`, and binds
nothing.
- a. a level written as a placeholder, `[part'h0',[ph-h1]]`, binds its name, and only such a
  level is called from outside the part
- b. a level that names a binding of the package, an *export* made by writing the level's
  name with a mark of its own at the end of the source
- c. another form, in the Regent's words

**PX-2. What the emitted carries of the match** (PS-7).
- a. the link only: the `<pin>` carries `ref` to each element it pins, so the model maps what
  is linked to where, and no meaning is written; the `xml` hash of a source with a resolved
  PIN moves
- b. nothing in the XML; the link lives in the envelope, beside `binds` and `ref`, where the
  plane reads it, and no `xml` hash moves

**The session's recommendation:** PX-1 a, PX-2 b. PX-1 a gives a level a name with the syntax a
name already has; PX-2 b carries the link where the model and the plane already read the
links, and keeps the XML as PS-7 says, not always writing the meaning.

## 7. The answers to §6 — 2026-12-10

In [`.decisions/`](../.decisions/README.md), round of 2026-12-10.

| | answer | what the Order builds |
|---|---|---|
| PX-1 | a | a level written as a placeholder, `[part'h0',[ph-h1]]`, binds its name, and only such a level is called from outside its part |
| PX-2 | a | the `<pin>` carries `ref` to each element it pins: the XML is the file the model reads, and the model is always aware of the PINs an Order declares; the `xml` hash of a source with a resolved PIN moves, by decision |

The session had recommended PX-2 b, the link in the envelope only.

## 8. What is built — 2026-12-24

The part no question blocks, committed as `8e5ac51`, the Rust only, on the Regent's word of
2026-12-17, *"proceed what you might code until blocking questions"*.

| answer | what stands |
|---|---|
| PN-1 a, PS-3 a | `PIN` takes `pin_on`; the plane sets `pin_off` on a PIN that asks |
| PN-2 a | `ask PinWithoutForm`, with `<needs>the form of the pin</needs>` |
| PS-1 c | the literal names a binding; the `id` is PY-1, in §10 |
| PS-2 | the last of the type before the PIN, and every one where none stands before it |
| PS-3 a | `ask PinMatchesNothing`, with `<needs>the rev it pins</needs>` |
| PS-4 | the last of the type inside the binding; the id and the limit are PY-1 and PY-2, in §10 |
| PS-5 b | each type of a chain pins, and asks, for itself; the hover says so |
| PX-1 a, in part | a level written as a placeholder stands for its part in a PIN's literal; `[ref'h1']` does not read it |
| PS-8 c | the protocol answers `pins`, and the source editor shows the match on hover; the plane shows it on the tile of the PIN (`91f53d5`), and VS Code through `glyph --lsp` (`22c2c53`), both of 2026-12-25 |
| PX-2 a | PY-3, in §10 |

`rust/crates/glyph-parse/tests/pins.rs` holds a probe for each answer, written from §5 and §7,
and the testkit names the two asks as the difference from the JS.

## 9. What the build asks

Measured with the `glyph` binary at `8e5ac51`.

| written | read at `8e5ac51` |
|---|---|
| `[rev#core'x']` | `<review>` holding `<off>#core</off>`, with no diagnostic |
| `[rev[id'core'],'x']` | `fix UnknownCommand`: `id` is no command |
| `[pin-rev'last block']` | the name of a binding, `last block`, which matches nothing |
| `[pin-rev[block]]` | `fix MissingStructName`: a block has to be named |
| `[pin-rev-block]` | a chain of two types |
| `[rev'a.txt'][pin-rev]` | `<pin type="rev"/>`; the `<review>` it pins has no name to be referred by |

**PY-1. How a command carries an `id`** (PS-1 c).
- a. a mark straight after the name, `[rev#core'x']`, which a PIN's literal then names,
  `[pin-rev'core']`; `#` after a name stops being text set aside
- b. a command of its own inside, `[rev[id'core'],'x']`, which adds a word to the vocabulary

**PY-2. How a PIN names a limit** (PS-4): the last block, the last section.
- a. the command inside the PIN, with no name, `[pin-rev[block]]` or `[pin-rev[section]]`: the match
  is the last of the type inside the last block, or section, before the PIN
- b. the limit as a literal, `[pin-rev'last block']`, two names no binding may then take

**PY-3. What `ref` writes for an element that has no name** (PX-2 a).
- a. the engine gives a pinned element with neither a name nor an `id` an `id` in the XML, its
  type and its number, `<review id="rev-01">`, and the `<pin>` carries `ref="rev-01"`; only
  a source with a resolved PIN moves
- b. the `<pin>` carries `ref` only to what has a name or an `id`, and the user is asked for one

**The session's recommendation:** PY-1 a, PY-2 a, PY-3 a.
- **PY-1 a** is one character beside the name it marks, and adds no word.
- **PY-2 a** keeps the literal for names, and gives a meaning to a form refused today, so no
  source that reads clean changes.
- **PY-3 a** lets the model follow every PIN, as PX-2 a asks, with nothing more to type.

**Answered on 2026-12-26:** PY-1 a, PY-2 a, PY-3 a.

## 10. What the answers of §9 built — 2026-12-26

The Rust only. `rust/crates/glyph-inverse/tests/marks.rs` holds a probe for each answer, written
from §9.

| answer | what stands |
|---|---|
| PY-1 a | `[rev#core'x']` is `<review id="core">`, and the envelope's `mark`; `[pin-rev'core']` pins that element where it is of the type, and the last of the type inside it where it is not. The id starts with a letter and holds letters, digits, `_` and `.`; it is read on a command written with `[`, and `#` anywhere else stays prose. An id written twice, or one a binding already took, is `fix DuplicateBinding`. The burn carries it on the head line |
| PY-2 a | `[pin-rev[block]]` and `[pin-rev[section]]`, written `<pin type="rev" within="block">`; one that finds none asks `PinMatchesNothing` |
| PY-3 a | the `<pin>` carries `ref`, the names of what it pins with a space between two. An element with neither a name nor an id takes its type and its number among those of its type, `rev-01`, and so does one whose name holds a space. The way back drops the engine's id, which it knows by its `-` |

`[pin-block]` and `[pin-section]` name a type, so neither is refused for having no name.
