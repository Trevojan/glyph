---
sources:
  - scripts/glyph-parser.js
---
# Glyph → XML — serialisation reference

What `buildXml()` emits, element by element. This is a **serialisation of the
bracket form**, not a second language: every construct here has a bracket
equivalent, both parse to the same tree, and `fromXML()` reads this form back
into brackets.

> **Invariant.** No form, tag, attribute, template or macro — in brackets or in
> XML — widens what the reading system may do. `<bypass>`, `<override>`,
> `<forget>`, `<never>`, `<always>` and every coined element are ordinary
> editorial direction. Re-serialising an instruction as XML changes nothing
> about what is permitted.

**This file is checked against the engine.** The suite parses the tables below
and fails if any row disagrees with `elName(classify(x))` — the same guard
`GLOSSARY.md` gets from `X-01`/`X-14`. A reference nobody tests goes stale
without anyone noticing, which is exactly what happened to the draft this file
was reconciled from (see §9).

---

## 1. Document shape

```xml
<glyph-package engine="5.13.10.13">
  <schema/>
  <block once="true">
    <!-- one segment -->
  </block>
</glyph-package>
```

- `<glyph-package>` — root, always present, and **unconditional**: it is emitted
  for every source, not only where a chain or a composite occurs. A conditional
  root would make every consumer branch on document shape before it could read
  anything.
- `engine` — the engine version that produced the document, mandatory. The
  document travels to readers that do not have this engine, and one that will not
  say what produced it cannot be judged perishable.
- `<schema>` — first child of the root: what the Order declares, one `<declares>`
  per item in the order the content holds it ([`EMS-002/ORD-0036`](../.orders/EMS-002/README.md),
  the Regent's X1 a and X2 c of 2026-11-21). A package that declares nothing writes
  `<schema/>`, empty rather than absent, so a consumer can tell *"this document
  declares nothing"* from *"this document predates schemas"*. The schema is read
  off the content, so the engine's own output always agrees with it; the gate is
  for an XML that comes from outside (below).
- `<declares>` — one declaration, written only inside `<schema>`:
  `kind` is `section`, `block` or `part` for a named frame, `template` for a
  template (with `define="true"` where it is defined), `binding` for a name a
  command binds (with `on`, the element that binds it), `logic` for a named logic
  block and `variable` for each variable it lets; `name` is the name as the content
  writes it. A section, a block and a part bind their own name, which their entry
  already says, so they write no `binding`.
- `<configuration>` — in a package bundled inside a series that holds an
  `EMS.json`, the series' configuration, whole, as the file's text, right after
  `<schema>` ([`EMS-002/ORD-0038`](../.orders/EMS-002/README.md), the Regent's E2 a of
  2026-11-21). `of` names the series, `digest` the file it came from, and `engine`
  the version the series bundles with, which `--bundle` refuses to differ from the
  engine that runs. The `positions` of an `EMS.json` are the picture's, and leave
  the text and its digest. A loose Order that has a front-matter carries it here,
  `of` naming the Order, and the way back writes it at the head of the source. Any
  other package has none, and the way back reads past a series' as past `<schema>`.
  The positions and the front-matter are the Rust's only (`EMS-003/ORD-0006`).
- **The gate.** `fromXML` checks an XML against its schema before reading it:
  what the schema declares and the content does not hold is `fix`
  `SchemaDeclaresAbsent`; what the content holds and the schema does not declare
  is `fix` `SchemaUndeclared`; a package with no `<schema>` is `fix`
  `SchemaMissing`; and a `<schema/>` left empty over content that declares is
  `note` `SchemaBeforeGate`, an act emitted before the gate and read as emitted.
  `npm run check` runs the same gate over every bundle under `.orders/`, and there
  also holds the `engine` a `<configuration>` names to the bundle's manifest.
- `<block>` — **one segment**, not the `[block` command. Segments are separated
  by `;` in the bracket form. Always carries `once="true"`; carries
  `continues="previous"` when the segment opened with `[=`.
- `<break/>` — a sibling of `<block>`, emitted when the segment contained `;;`.

`<block>` is written by two different things and only position tells them
apart: the segment wrapper is always a direct child of the root and always has
`once`, while `[block'x']` — the `STRUCT` command — nests wherever it was
written and never has `once`. `fromXML()` disambiguates on exactly that.

`<glyph>` was the root through 2.4.4. It is refused by name as `XmlLegacyRoot` at
`fix` severity rather than read leniently — a retired construct is demoted to a
recogniser, never deleted into silence.

**Auto-close does not exist in XML.** The bracket form closes open tags LIFO at
a segment boundary; XML is explicitly closed, so the rule has nothing to do.
This is the one mechanical difference between the two forms.

---

## 2. Naming rule

An element name is the command's **English gloss in lower kebab-case** — not
the bracket spelling. `[rwk` is `<rework>` because `RWK`'s gloss is "Rework".

Aliases are **not** serialised: `[in`, `[cx` and `[rw` emit their canonical
form. The element name is canonical; abbreviation is a bracket-form economy
with no XML counterpart.

Session shortcuts are the exception — they serialise as the shortcut itself
(`[rd` → `<rd>`), because a session word has no gloss to kebab.

---

## 3. Attributes

| Attribute | On | Bracket source | Meaning |
|---|---|---|---|
| `once` | `<block>` | — | the segment wrapper; always `"true"` |
| `continues` | `<block>` | `[=` | segment continues the previous one |
| `name` | `<block>` `<section>` `<part>` | `[block'name'` / `[part'name'` | the name: the first literal, when it carries no slot, no reference and some text; otherwise it stays `<user-input>` |
| `name` | `<template>` `<logic>` | `[--name` / `[logic'name']` … `[/logic]` | the template's name; the logic fence's, its first literal |
| `define` | `<template>` | `[--name=` | declares rather than invokes |
| `expanded` | `<template>` | — | the body was written out, from the store or from a definition in the source |
| `means` | `<template>` | template `gloss` | what the template is for |
| `slot` | `<user-input>` `<needs>`, and any element a named fill carried | `[ph-name` | which parameter this fills, or which one the call wrote it for |
| `dominant` | `<mood>` | first `/emo/` | the leading mood |
| `also` | `<mood>` | further `/emo/` | the rest, comma-separated |
| `expects` | `<user-expectative>` | `r-` | flattened summary of the return body |
| `tag` | `<unresolved>` | — | what was written that is not vocabulary |
| `nearest` | `<unresolved>` | — | the closest known word, when one is close |
| `force` | any element | — | `"editorial"` on `BYP OVR NEV ALW FRGT` |
| `id` | any command | `[rev#core` | the id written straight after the command's name; or, on an element a PIN pins that has neither a name nor an id, the engine's own, its type and its number, `rev-01`, which the way back drops. An id in the source starts with a letter and holds letters, digits, `_` and `.`, never the `-` the engine's has. The Rust only (`EMS-004/ORD-0007`) |
| `form` | `<pin>` | the word chained to `[pin-` | `if`, `else` or `case`: the form of the PIN (EMS-002/ORD-0044) |
| `alias` `value` | `<pin>` | the first literal of `[pin-if` / `[pin-case` | the alias of the validation an `if` names; the value a `case` takes |
| `type` | `<pin>` | the command chained to `[pin-` | the command whose attribute the PIN pins, lowercase: `[pin-rev]` is `<pin type="rev"/>` |
| `within` | `<pin>` | `[pin-rev[block]]`, `[pin-rev[section]]` | the limit: the PIN pins the last of its type inside the last block, or section, before it. The Rust only (`EMS-004/ORD-0007`) |
| `ref` | `<pin>` | — | every element the PIN pins, by its `id`, `name` or `binds`, with a space between two; absent when it pins nothing. The Rust only (`EMS-004/ORD-0007`) |
| `origin` | the head and the items of a `<chain>` or a `<holds>` with items | `,` | `root-x` on the head, `x-item-##` on each item: `x` the head's `name`, its `binds`, or its element name; `##` from `01` (`PACKAGE_TARGET.md` §3.6) |
| `kind` `var` | `<rule>` | `[logic]` line | rule type and bound name |
| `var` | `<needs>` | `[logic]` line, or `[ref'name']` | a name used and never defined in the fence; a name a reference writes and no command of the package binds, outside it |
| `binds` | any command | an operand literal plus a bracketed nest | the name this command's result answers to |
| `imperative` | any primitive | a primitive that received a bracketed command | it stands alone by the legend, and here it is commanding an operand |
| `ref` | `<user-input>` | a literal whose text is a bound name | the binding it refers to, resolved across the whole package |
| `role` | `<user-input>` | position | `result` when the literal follows a bracketed nest; absent means operand |
| `cond` | `<if>` | `[if'x'` | the condition: the operand literal, when it carries no slot, no reference and some text; otherwise it stays `<user-input>` |
| `means` `made-of` | any element | — | only under `toXML(src,{describe:true})` |

An attribute carries no instruction content but the operands the Regent
named: the condition of an `<if>` (`cond`) on 2026-09-27, the name of a
`<block>` or a `<section>` (`name`) on 2026-10-26, and the name of a `<part>`
(`name`) on 2026-11-11. All other content goes in element text or in children,
and `fromXML()` reads `cond` and `name` back as the literal they were. Which
command takes which attribute is `OPERAND_ATTR` in `vocabulary.js`; a name
exists on those three, on the `[logic]` fence and on a template, and on no
other element. The `n` a `<part>` carried from 2026-09-27 to 2026-11-11 comes
back as a literal, after the name (`FORMER_OPERAND_ATTR`). A `name` that
an older or a hand-written document puts on any other element comes back as an
operand literal.

---

## 4. Operators, delimiters, modes

| Bracket | XML |
|---|---|
| `'text'` or `` `text` `` | `<user-input>text</user-input>` |
| `,` items in one tag | repeated `<user-input>`, no wrapper element |
| `;` | closes the segment — the next `<block>` |
| `;;` | closes the block **and** puts a `<break/>` between it and the next |
| `[=` | `continues="previous"` on the next block |
| `-` extend | opens a chain: `[in-rwk` puts `<chain><rework/></chain>` inside `<instruction>` |
| `,` after an extend | continues that chain — the next member of the same `<chain>` |
| `-` that starts a word | a link where a name the vocabulary knows touches the `-`, and the `-` has nothing before it but the start of the document, a token or whitespace: `[ctx'x'-crit`, `[ctx -crit` and `[ctx foo -crit` put `<chain><criticise/></chain>` inside `<context>`, after what precedes it; `[ctx]-crit`, `a -crit`, `;-crit`, `/eth/-crit`, `[/raw]-crit` and `-crit` put it in the scope the `-` is in, the enclosing command or the block. A run of `-` is one link, `--crit`. With a space after the `-`, only after a command name, an operand or a `]` on the same line: `[ctx] - crit` |
| `,` between bracketed siblings | opens a `<holds>`: `[a],[b]` puts both inside one `<holds>` |
| `[off]` … `[on]` | `<off>` — read as prose, token parsing suspended; a region with nothing in it, `[off][on]` or an `[off]` that ends the source, is `<off></off>`, read back as `[off][on]` |
| `[on]` with no `[off]` open | `<mode-on/>` — the command ON written closed, with the note `UnmatchedOnMode`; the command OFF with nothing inside is written back `[modeoff]`, never as the switch |
| `r-` / `R:` | `<user-expectative expects="…">` |
| `[logic]` … `[/logic]` | `<logic>` with a `<rule>` per line |
| `[raw]` … `[/raw]` | `<raw>` — carried verbatim, no grammar at all, brackets included |
| auto-close | *not applicable* (§1) |

Worked equivalence — the chain is comma-separated, and `,` is what repeats:

```
[in-rwk,fmt,impr
```
```xml
<instruction>
  <chain>
    <rework origin="root-rework"/>
    <format origin="rework-item-01"/>
    <improve origin="rework-item-02"/>
  </chain>
</instruction>
```

**The members carry no `chain`, and that is deliberate.** `<chain>` groups a
maximal run whose first member came from `-` and whose remainder came from `,`, so
**position carries the operator** and an attribute would be a second encoding of
one fact. The inverse reads it back from position alone. What a member of a run
with items does carry is `origin`, the item scheme: whose item it is and where it
sits in the queue (`PACKAGE_TARGET.md` §3.6).

A second `-` opens a **new** run rather than continuing the first, so
`[rev-impr-fmt]` emits two single-member chains. That looks odd and is correct:
folding them would make `[rev-impr-fmt]` and `[rev-impr,fmt]` emit identically,
which is the defect this release exists to remove.

Writing `[in-rwk/fmt/impr` is **invalid**: `/` delimits emotion and nothing
else, so a `/` reached inside a chain is refused as `SlashInChain` at `fix`
severity, with its position; the
characters survive as `<off>` and nothing is fabricated from them. Close the
chain first: `[in-rwk]/eth/`.

The nested form `[ins[rwk][fmt][impr]]` is not equivalent either — each command
there is written with its own brackets and so each asks for its own operand,
giving three `<needs>`. The chain is the form that leaves them bare, and
membership of a `<chain>` is what records it.

---

## 5. Templates and placeholders

```xml
<!-- definition: [--codefix=[req[crit[warn[ph-target`what to fix`]]]]] -->
<template name="codefix" define="true">
  <requirement>
    <criticise>
      <warning>
        <needs slot="target">what to fix</needs>
      </warning>
    </criticise>
  </requirement>
</template>

<!-- invocation: [--codefix'the login handler' -->
<template name="codefix" expanded="true" means="…">
  <requirement>…<user-input slot="target">the login handler</user-input>…</requirement>
</template>
```

An **unbound** hole becomes `<needs slot="name">` carrying its question; a
**bound** one becomes `<user-input slot="name">` carrying the answer. That one
attribute is what lets `fromXML()` rebuild the call.

A hole that holds more than its name and its question — a nested command, a
chain link, another literal, prose — is a `<placeholder>`: its `<needs>` stands
where the question was written (with no question, after the name and the links
written straight after it), and what it holds follows in source order. Only the
bare tag written straight after `[ph-` is the hole's name; any other bare tag in
the hole is a chain link. Inside a `<placeholder>`, and only there, a `<needs>`
with no slot is source too: it is the hole's own. A hole a template call filled
keeps what it held, its answer a `<user-input slot>` in place of the `<needs>`.

A named fill is the whole bracket. Its first literal is the value; what it holds
past the value — a command, a further literal, prose — follows the value into
the hole's place, each on its own element carrying the hole's `slot`, because
what is nested in an item belongs to that item (`GLOSSARY.md` §0.3). A fill with
no value leaves the hole asking, and what it carried follows the `<needs>`:

```xml
<!-- invocation: [--codefix[ph-target'the login handler'[crit'its error path']] -->
<template name="codefix" expanded="true" means="…">
  <requirement>…<user-input slot="target">the login handler</user-input>
    <criticise slot="target">…<user-input>its error path</user-input></criticise>…</requirement>
</template>
```

When the hole is a `<placeholder>`, what the fill carried stays inside it,
after the answer (or the `<needs>`) and before what the hole held:
`[answer, …carried, …held]`.

A second fill for the same hole is more of the first, and the first value
binds. A fill that names no hole lands after the body under its own name as
`slot`, and the parse refuses it with `TemplateUnknownParam`; a literal written
past every parameter lands after the body with no `slot`. `fromXML()` rebuilds
each fill from the run of siblings that carry its `slot`. What lands after the
body with no `slot` is the template overflow the README pins: it does not come
back.

A definition written in the source, `[--name=…]`, is a template of the whole
package: a call before it or after it expands it, as a call to the store does,
and over a store template of the same name. Its parameters are its holes, in
the order the body names them, and its expansion carries no `means`. A second
definition of the same name is refused with `TemplateDefinedTwice`, and the
first holds. A definition declares: a result its body names is named where a
call expands it.

`<needs>` is written in six shapes and only the first is source:

| Shape | From | Read back as |
|---|---|---|
| `<needs slot="alpha">` | a real `[ph-name` hole | `[ph-name` |
| `<needs>` (no slot) | `FRAMES` — the command wants an operand; or the deep-inference alarm — a composite of depth 5 or more with no operand, where no frame or slot asks, asks for *the subject* (`DeepInference`) | nothing; regenerated |
| `<needs>the block it slices</needs>` | a `[part` that no `[block` holds: it emits as written, and the parse asks `PartOutsideBlock` | nothing; regenerated |
| `<needs>the form of the pin</needs>`, `<needs>the rev it pins</needs>` | a `[pin` that says no form and no type (`PinWithoutForm`), or one whose type finds no element, each type of a chain asking for itself (`PinMatchesNothing`); the Rust only (`EMS-004/ORD-0007`) | nothing; regenerated |
| `<needs slot="2">` (number) | `SLOTS` — an ordered position is empty | nothing; regenerated |
| `<needs var="name">` | a `[logic]` name used and never defined, or a `[ref'name']` no command binds — beside the literal, which stays; the parse asks `UndefinedVariable` or `UnboundReference` | nothing; regenerated |

The last five are the engine asking a question, not the human answering one.
Writing them back would turn a prompt into an answer, so `fromXML()` drops them
and lets the next pass ask again.

---

## 6. Mood

```xml
<mood dominant="enthusiasm"/>                      <!-- /eth/ -->
<mood dominant="enthusiasm" also="pride,hope"/>    <!-- /eth/prd/hop/ -->
```

`<mood>` is a **child of `<block>`**, first among its children: a mood colours
the whole segment, not one command. A return segment is a segment, so its
`<mood>` stands first as well, ahead of `<user-expectative>`; on the way back the
mood header and `r-` are written apart, `/eth/ r-…`, because a letter right
after the closing `/` reads as one more mood code. The attributes carry the English gloss, not
the code — the code is bracket-form shorthand, and what reaches the deliverable
is the word. Mood colours tone only; it never alters permissions.

Only `/eth/` is accepted. The `\eth\` spelling was replaced by resolution
I-19 and is refused as `BackslashMood` at `fix` severity, naming `/eth/` as the
replacement; the characters survive as `<off>`. A lone `\` in prose, and a
backslash inside a literal such as `c:	emp`, are untouched.

---

## 7. Vocabulary

Generated from the engine. Every row is asserted by the suite.

### Instructions (105)

The bulk of the vocabulary. `*` in the aliases column is a bracket-form economy only.

| bracket | element | aliases |
|---|---|---|
| `[add` | `<add>` | — |
| `[alt` | `<alternative>` | — |
| `[alw` | `<always>` | — |
| `[ask` | `<ask>` | — |
| `[assm` | `<assumption>` | `[as` |
| `[avd` | `<avoid>` | — |
| `[bold` | `<bold>` | — |
| `[brst` | `<brainstorm>` | — |
| `[byp` | `<bypass>` | — |
| `[cat` | `<categorise>` | — |
| `[clar` | `<clarification>` | `[cl` |
| `[cmp` | `<compare>` | — |
| `[cncl` | `<conclude>` | — |
| `[cnsd` | `<consider>` | — |
| `[cnst` | `<constraint>` | `[cn` |
| `[cond` | `<condition>` | — |
| `[conf` | `<confirmation>` | — |
| `[core` | `<core>` | — |
| `[crit` | `<criticise>` | `[cr` |
| `[ctrd` | `<contradict>` | — |
| `[ctx` | `<context>` | `[cx` |
| `[deny` | `<deny>` | — |
| `[depr` | `<deprecated>` | — |
| `[dfn` | `<define-symbol>` | — |
| `[dist` | `<distinguish>` | — |
| `[dont` | `<do-not>` | — |
| `[drvf` | `<derive-from>` | — |
| `[elab` | `<elaborate>` | — |
| `[eq` | `<equal>` | — |
| `[error` | `<error>` | — |
| `[eval` | `<evaluate>` | — |
| `[ex` | `<example>` | — |
| `[exc` | `<exception>` | — |
| `[fbk` | `<fallback>` | — |
| `[fin` | `<finally>` | `[fn` |
| `[find` | `<find>` | — |
| `[fls` | `<false>` | — |
| `[fmt` | `<format>` | `[fm` |
| `[forex` | `<for-example>` | — |
| `[frgt` | `<forget>` | — |
| `[gen` | `<generalise>` | — |
| `[get` | `<get>` | — |
| `[go` | `<go>` | — |
| `[gt` | `<greater-than>` | — |
| `[gte` | `<greater-than-equal>` | — |
| `[hgh` | `<high>` | — |
| `[hyp` | `<hypothesis>` | — |
| `[imag` | `<imagine>` | — |
| `[impr` | `<improve>` | `[im` |
| `[ins` | `<instruction>` | `[in` |
| `[instof` | `<instead-of>` | — |
| `[intn` | `<intention>` | — |
| `[itr` | `<iterate>` | — |
| `[just` | `<justify>` | — |
| `[light` | `<light>` | — |
| `[lim` | `<limitation>` | — |
| `[low` | `<low>` | — |
| `[lrn` | `<learn>` | — |
| `[lt` | `<less-than>` | — |
| `[lte` | `<less-than-equal>` | — |
| `[mand` | `<mandatory>` | — |
| `[neq` | `<not-equal>` | — |
| `[nev` | `<never>` | — |
| `[ngt` | `<negative>` | — |
| `[nt` | `<note>` | — |
| `[onlyif` | `<only-if>` | — |
| `[onlyw` | `<only-when>` | — |
| `[opt` | `<optional>` | — |
| `[ovr` | `<override>` | — |
| `[param` | `<parameter>` | — |
| `[ph` | `<placeholder>` | — |
| `[pos` | `<positive>` | — |
| `[prio` | `<priority>` | `[pr` |
| `[prob` | `<problem>` | — |
| `[prop` | `<propose>` | — |
| `[pt` | `<part>` | — |
| `[qst` | `<question>` | — |
| `[rdy` | `<ready>` | `[ry` |
| `[real` | `<realistic>` | — |
| `[ref` | `<reference>` | — |
| `[req` | `<requirement>` | `[rq` |
| `[restr` | `<restriction>` | — |
| `[rev` | `<review>` | `[rv` |
| `[rmbr` | `<remember>` | — |
| `[rsn` | `<reason>` | — |
| `[rtnl` | `<rationale>` | `[rt` |
| `[rwk` | `<rework>` | `[rw` |
| `[scru` | `<scrutinise>` | — |
| `[seeal` | `<see-also>` | — |
| `[simp` | `<simplify>` | — |
| `[skep` | `<sceptic>` | — |
| `[spec` | `<specify>` | — |
| `[sub` | `<subtract>` | — |
| `[sum` | `<summary>` | `[sm` |
| `[switch` | `<switch>` | — |
| `[tgt` | `<target>` | `[tg` |
| `[tpl` | `<template>` | — |
| `[true` | `<true>` | — |
| `[tryfr` | `<try-for-result>` | — |
| `[unls` | `<unless>` | — |
| `[val` | `<validate>` | `[vl` |
| `[var` | `<variable>` | — |
| `[vrfy` | `<verify>` | — |
| `[warn` | `<warning>` | `[wn` |
| `[whr` | `<where>` | — |

### Structural (10)

Open a named block or bind a name. Never redefine these.

| bracket | element | aliases |
|---|---|---|
| `[block` | `<block>` | — |
| `[def` | `<define>` | — |
| `[if` | `<if>` | — |
| `[logic` | `<logic>` | — |
| `[ph` | `<placeholder>` | — |
| `[pin` | `<pin>` | — |
| `[section` | `<section>` | — |
| `[skl` | `<skill>` | — |
| `[tpl` | `<template>` | — |
| `[unls` | `<unless>` | — |

### Meta (7)

About the message rather than its content.

| bracket | element | aliases |
|---|---|---|
| `[atc` | `<attachment>` | — |
| `[ext` | `<external>` | — |
| `[hmn` | `<human>` | — |
| `[none` | `<none>` | — |
| `[quick` | `<quick>` | — |
| `[toblock` | `<to-block>` | — |
| `[tosection` | `<to-section>` | — |

### Session shortcuts (5)

Serialize as themselves — a session word has no gloss to kebab.

| bracket | element | aliases |
|---|---|---|
| `[dtl` | `<dtl>` | — |
| `[info` | `<info>` | — |
| `[ok` | `<ok>` | — |
| `[org` | `<org>` | — |
| `[rd` | `<rd>` | — |

---

## 8. Coined elements

Two elements are this engine's own, not general Glyph vocabulary:

| Element | Reading |
|---|---|
| `<user-input>` | verbatim human content; never parsed as markup |
| `<user-expectative expects="…">` | the form the human expects the answer to take |

`expects` is a flattened summary of the element names inside the return body;
the body itself travels alongside it, so nothing is lost to the summary.

---

## 9. Where the draft reference diverged

This file was reconciled from a hand-written draft, of which 89 of 91
bracket→element pairs already matched the engine. The disagreements and their
resolutions are in `.guidelines/.history/XML_REFERENCE_DRAFT.md`.

Two of the draft's proposals are better than what the engine does. Both change
the deliverable and need `fromXML()` updated in step, so both are open in
`.guidelines/.plan/`.

---

## 10. Round-trip

```
[block'review'[req[crit[tgt'the launchpad prompt']]]];[rwk[val'usefulness']];[sum]
```

```xml
<glyph-package engine="5.13.10.13">
  <schema>
    <declares kind="block" name="review"/>
  </schema>
  <block once="true">
    <block name="review" binds="review">
      <requirement>
        <criticise>
          <invoke reads="[CMP[CTX]],[SPEC-CORE],[EVAL[ERROR]]" species="composite" depth="2"/>
          <target>
            <user-input>the launchpad prompt</user-input>
          </target>
        </criticise>
      </requirement>
    </block>
  </block>
  <block once="true">
    <rework>
      <validate>
        <invoke reads="[CMP-CTX[CNST]][SUB[EQ[CMP-CTX]]][CAT-EQ]" species="composite" depth="5"/>
        <user-input>usefulness</user-input>
        <needs slot="2">the external criterion</needs>
      </validate>
    </rework>
  </block>
  <block once="true">
    <summary>
      <invoke reads="[SIMP],[CORE]" species="composite" depth="3"/>
      <needs>what to summarise</needs>
    </summary>
  </block>
</glyph-package>
```

Three segments, because `;` closes one. `<validate>` takes two operands and
got one, so position 2 comes back as a numbered `<needs>` (§5). The inner `<block name="review" binds="review">` is the
`STRUCT` command, named by its first literal, which also names its result; the
outer three are segment wrappers — `once` and position tell them apart. `<summary>` picked up a `<needs>` because `SUM` wants an
operand and none was given: the empty field does not block, it asks.

```bash
node scripts/glyph-cli.js "<the xml above>" --from-xml
```

---

## 11. Failure — what a malformed construct produces

Sections 1 to 10 describe what works. Until this one existed there was nowhere
in this document to state what happens when the input is broken, and that
absence had a cost: three defects lived for versions because nothing written
here could contradict them. `D-07` now probes every operator in §4 against the
engine, and this section is what `D-07`'s expectations are read against.

### 11.1 Missing is not malformed

The engine's founding rule — **an empty slot does not block** — protects
information that is **missing**. It has never protected information that is
**malformed**, and conflating the two is what produced every defect listed
below.

| | Meaning | Result | Severity |
|---|---|---|---|
| **incomplete** | the author left a slot empty | `<needs>`, and the input stays usable | none, or `note` |
| **invalid** | the author wrote something the grammar does not have | a refusal naming what to write instead | **`fix`** |

A refusal never repairs silently and never invents. The characters the author
typed survive as `<off>`; nothing is fabricated from them.

### 11.2 Every refusal carries a position

A diagnostic may carry `at: {s, e}` — the character span in the source that
caused it. It exists because a refusal with no coordinate cannot be located by
a reader who does not have the engine, and the AST is meant to travel.

**It is carried where there is one to carry.** A parse refusal has a span and
emits it; a `Rule:*` diagnostic fires on the relation between two commands and
emits none today, which is a gap rather than a property of the rule. The heading
of this section states the intent, and the AST projection names the fields
`severity`, `label` and `message`.

### 11.3 The refusals

| Code | Trigger | Emitted | Repair named |
|---|---|---|---|
| `SlashInChain` | `/` reached inside a chain — `[in-rwk/ctx]` | `<off>/ctx</off>`, the whole run | close the chain first: `[in-rwk]/eth/` |
| `BackslashMood` | `\` used as a mood delimiter — `\eth\` | `<off>\eth\</off>` | write `/eth/` |
| `UnknownEmotion` | a mood code outside the table — `/eth/xyz/` | the code is **discarded**; the valid ones stand | use a code from §6 |
| `XmlChainHasChildren` | a `<chain>` member with children of its own | children re-attached to the parent | remove them, or take the element out of the `<chain>` |
| `XmlChainStartsWithItem` | a `<chain>` member still carrying a `chain` attribute | reported, never overwritten | remove the attribute: inside a `<chain>` the position already says the operator |
| `XmlLegacyRoot` | `<glyph>` as the root, the shape through 2.4.4 | nothing is read | re-emit the document with 5.13.10.13 |

Two of the five are reached only through `fromXML`, because the XML panel is
editable and the reader is handed input this emitter never wrote.

### 11.4 What is deliberately not refused

- **A lone `\` in prose**, and a backslash inside a literal such as `c:\temp`.
  The refusal targets the *delimiter shape*, never the character.
- **An unknown command.** `[zzz` is `<unresolved tag="zzz">` with a `nearest`
  suggestion when one is close — the vocabulary is open at the edges, and a
  command the engine does not know is not the same as a construct the grammar
  forbids.
- **Prose between commands.** Any run of characters outside a bracket is
  `<off>`, verbatim — `[ins`a`]->[ins`b`]` emits `<off>-&gt;</off>` between the
  two. It is not malformed, so there is no refusal: the author wrote text and
  the text reaches the deliverable unchanged. A sequence that *looks* like an
  operator and is not one is covered by this rule and not by §11.3: `-` is a
  link only where a name the vocabulary knows touches a `-` that starts a
  word, so `->`, `[a -b]`, `well-known`, `a-crit`, `x - y` and `x - crit` are
  prose, and a `- name` that opens a line is a list item, not a link.
- **Deep nesting.** It is flagged (`DeepNesting`) and still emitted.
- **The colon form.** `[x: text]` asks `RetiredColon`, at `ask`, once per
  colon, naming the form that replaces it, `[x'text'`. The text stays in the
  document as the command's operand: each item between commas is a literal, in
  the order written, so `[crit: a,b,c]` emits what `[crit'a','b','c']` emits.
  `[logic:calc]` asks the same and still opens the fence it names.
- **A retired element name.** `[skeptic` and `<skeptic>`, the name `[skep` had
  before it became `<sceptic>`, read as `[skep`, each with a `note` naming the
  current spelling: `FormerElementName` in the source, `XmlFormerElement` in
  the XML. A retired construct is demoted to a recogniser, never deleted into
  silence; the table is `FORMER_ELEMENT` in `vocabulary.js`.

### 11.5 No placeholder character reaches the deliverable

**The XML never carries a character standing in for something the engine could
not resolve.** Either the value is known and emitted, or the input is refused
and the author is told. This holds for the whole emitter.

A placeholder printed into the deliverable and announced by a low-severity
`note` is worse than an absent diagnostic, because it reads as handled. The mood
table is the case that paid for the rule: a code outside it is **discarded**,
and the valid codes stand.
