---
sources:
  - scripts/glyph-cli.js#@block:flags
---
# Glyph

A shorthand command notation that compiles to structured XML. You write
`[crit'the parser'][ctx'api/orders.py']`; the engine answers a `glyph-package`
ready to paste into a chat:

```xml
<glyph-package engine="5.13.10.13">
  <schema/>
  <block once="true">
    <criticise>
      <invoke reads="[CMP[CTX]],[SPEC-CORE],[EVAL[ERROR]]" species="composite" depth="2"/>
      <user-input>the parser</user-input>
    </criticise>
    <context>
      <user-input>api/orders.py</user-input>
    </context>
  </block>
</glyph-package>
```

**The AST is the source of truth.** The XML, the `.hgml` burn and the
`GlyphAST` JSON envelope are projections of it.

**An empty slot does not block.** Missing information becomes `<needs>` in the
XML instead of an error: send it incomplete, get it back filled in. Diagnostics
carry one of three severities: `fix` refuses, `ask` asks, `note` observes.

> **Language.** Everything that reaches the deliverable is English: the
> vocabulary, the definitions, the slot questions, the XML. The interface is
> pt-BR.

| | |
|---|---|
| version | **5.13.10.13** (`package.json`, `.claude-plugin/plugin.json`, the `engine` attribute of every package) |
| engines | the JS core in `scripts/core/` (the oracle) and the Rust engine in `rust/`, held byte-identical to it |
| toolchain | Node ≥ 18, zero dependencies; Rust **1.97.0**, pinned by `rust-toolchain.toml` |
| license | Apache-2.0 |
| where the work stands | [`.guidelines/.shortcuts/README.md`](.guidelines/.shortcuts/README.md) |

---

## The four formats

One source, three projections. Every Order this repository bundles carries all
four, so Glyph's own tooling is exercised on each of them.

| format | extension | what it is |
|---|---|---|
| **PGML** | `.pgml` | the source: bracket notation, written by hand |
| **XML** | `.xml` | the `glyph-package` — the deliverable |
| **JSON** | `.json` | the `GlyphAST` envelope (schema 3): the tree itself, validated against `.guidelines/.sources/ast-schema.json` |
| **HGML** | `.hgml` | the atomic burn: every composite replaced by its formula until only hieroglyphs remain. Still valid Glyph, so it reads back in; read mainly to drive engine work |

The `.hgml` is derived from the tree, never before it, which is why it cannot be
the source of truth ([`HGML_CONVERGENCE.md`](.guidelines/.sources/HGML_CONVERGENCE.md) §6).
The chain also runs backwards: `--from-xml` reads the emitter's own output back
into PGML.

---

## Run it

### The app, on the Rust binary — no Node

```bash
cargo build --release --manifest-path rust/Cargo.toml -p glyph-cli
rust/target/release/glyph --serve                                  # the app at http://127.0.0.1:8732, in its own window
rust/target/release/glyph --serve --orders .guidelines/.orders     # and the series of that folder under /orders
rust/target/release/glyph --install                                # installs itself for this Windows user
rust/target/release/glyph --uninstall                              # removes the install; the stores and the window profile stay
```

`glyph --serve` answers the page out of the binary and `POST /engine` with the
engine, on one localhost origin. The page opens in a window of its own
(`msedge --app`, profile in `%LOCALAPPDATA%\Glyph\window\`), and the engine stops
when its last window closes; without Edge the page opens in the default browser.
The engine reads the stores in `%APPDATA%\Glyph\stores\` when that folder holds
them. `--install` copies the binary to `%LOCALAPPDATA%\Programs\Glyph\` as a
windowed program, seeds the stores with this repository's basic templates without
overwriting a user's own, and writes a Start-menu shortcut and an *Apps* uninstall
entry. Double-clicking `glyph.exe` installs and opens the app. Typed in a terminal
on Windows, `glyph --serve` hands over to a copy of itself with no console and
ends, so no terminal stays beside the window; it stays in the terminal when its
output goes to another program or with `--no-open`. `--port N` and
`--no-open` adjust `--serve`; `--no-register` leaves the registry alone.

`--orders <folder>` opens a folder of Orders for the page: `GET /orders` lists its
series, the loose Orders, those of `NEM/` and the repair queue,
`GET /orders/EMS-###` reads a series (its `EMS.json`, register, spec and Orders),
and `GET /orders/EMS-###/ORD-####` an Order's files.
`POST /orders/check`, `/orders/repair`, `/orders/bundle` and `/orders/series`
(`application/json`) run the matching command over that folder and answer
`{"code","out","err"}`, byte for byte what the command line answers.
`POST /orders/draft` writes a `.pgml` under a series' `drafts/` and nowhere else,
and `POST /orders/positions` places a node of an Order on the plane, in the
`positions` of its series' `EMS.json`.
Without `--orders` the page asks for the folder once, and the app keeps the last
one named there, in `orders.json` beside its stores. A path outside the folder is refused as
`OutsideFolder`, another origin as `ForeignOrigin`, and with no folder opened every
route answers `NoFolder`.

### The app, on Node

**Double-click `glyph.cmd`**, or:

```bash
npm run serve                        # node scripts/serve-dev.js — serves and opens the browser
node scripts/serve-dev.js --no-open  # serves only
node scripts/serve-dev.js --engine rust   # relays POST /engine to the Rust glyph-engine
```

It serves at `http://localhost:8731` (reachable from other devices on the same
network) with `Cache-Control: no-store`, so an edited `.js` needs only a reload.
`POST /engine` takes one JSON request and answers one JSON line, from
`scripts/glyph-protocol.js` or, with `--engine rust`, from the Rust
`glyph-engine`. The page answers through that relay only: it holds no file of
the JS engine, and `glyph --serve` serves the same page with the Rust engine
behind it.

> **Serve it; do not open the HTML from disk.** Opened from disk, the page has
> no engine to ask and says it needs the app.

### The command line

The Rust binary and the JS CLI answer the same flags with the same bytes.

```bash
rust/target/release/glyph "[crit'the parser']" --xml
node scripts/glyph-cli.js "[crit'the parser']" --xml
echo "[crit'the parser']" | rust/target/release/glyph      # no argument: Glyph on stdin, XML out
```

| flag | answers |
|---|---|
| `--xml` | the `glyph-package` (default) |
| `--ast` | the AST as JSON |
| `--diag` | the diagnostics only |
| `--hgml` | the atomic burn |
| `--expand` | what a command is made of — takes a NAME (`CRIT`), not source |
| `--from-xml` | the way back: XML to PGML |
| `--file <path>`, `-f`, `--file=<path>` | reads the source from disk |
| `--bundle --out <dir>` | emits the next Order — see below |
| `--zip` | inside a series, also writes `ORD-####.zip` beside the folder |

Modes: `--xml` (default) · `--ast` · `--diag` · `--hgml` · `--expand` ·
`--from-xml`.

`--file` is the only way in from disk. A bare path given as source is refused
rather than compiled as a ten-character string about a filename.

```bash
node scripts/glyph-cli.js "[prob'timeout']" --hgml
```
```
[error
  'timeout'
  [ctx[/ctx]
[/error]
```

The burn is an **expansion, not a compression**: a composite is worth about 15
hieroglyphs, and `[hyp]` reaches 97.

```bash
node scripts/glyph-cli.js CRIT --expand
```
```
CRIT  [composite]  nível 2
  fórmula: [CMP[CTX]],[SPEC-CORE],[EVAL[ERROR]]
  15 hieróglifos: CMP CTX SPEC CORE REAL CORE CTX DIST SKL REF DEF SPEC CORE CTX ERROR
```

`--from-xml` never throws: bad XML comes back as diagnostics, the way `parse()`
answers bad Glyph with gaps.

```bash
node scripts/glyph-cli.js "$(node scripts/glyph-cli.js "[crit'teste']" --xml)" --from-xml
```
```
[crit'teste']
```

Two things do not survive the trip, and tests pin both: content appended past a
template's declared params is dropped, and text holding `'`, a backtick or `[` is
substituted. `<needs>` returns as nothing and is regenerated: it is the engine's
question, not the human's answer. `\` is preserved; `]` ends a literal at parse
time under either quote, with no escape, so `[logic]…[/logic]` is the one
construct that carries a bracket through
([`INTAKE-VARIABLES.md`](.guidelines/.orders/INTAKE-VARIABLES.md) §1.3).

`describe` makes the XML carry its own semantics, so its reader needs no Glyph
vocabulary loaded. It is off by default: it changes the deliverable and costs
about 59% more XML.

```xml
<review means="A reading sweep looking for error or inconsistency, with no formal comparison.">
  <user-input>the diff</user-input>
</review>
```

### Orders — `--bundle`, `--check`, `--repair`

Orders live in series, `.guidelines/.orders/EMS-###/`, each in a folder `ORD-####/`, numbered like
ADRs: the next number is the highest `ORD-####` in that series plus one, and the
count restarts in each series. Each Order carries the four formats and a
manifest (`ORD-####.pgml` `.xml` `.json` `.hgml` `.manifest.json`). Outside a
series the same five files go into `ORD-####.zip`, numbered by the highest
`ORD-####` at the destination; a dated id such as `ORD-2026-08-30-01` does not
count as 2026.

This repository bundles into a series with the Rust binary, which also checks
where the Order says it stands:

```bash
cargo run -q --manifest-path rust/Cargo.toml -p glyph-cli --bin glyph -- --file source.pgml --bundle --out .guidelines/.orders/EMS-002
glyph --check .guidelines/.orders     # coherence between Orders
glyph --repair .guidelines/.orders    # the queue of what --check refuses, per series
glyph --version
```

The claim — `[ref'EMS']` for the series, `[ref'nem']` for a loose Order in
`.orders/NEM/`, `[ref'ORD-####']` for an Order of the same folder — goes into the
manifest as `relates`; a claim the destination does not answer is refused with
nothing written. `--repair` keeps a `REPAIR.json` beside each series' `EMS.json`
and proposes a destination for each refused Order; `--apply <Order>` moves it
there (or `--to <folder>`), renumbered and adapted, and `--remove` removes it.

A series says its category in its `EMS.json`, `"state"`: `open`, `on-hold`, `rework` or
`closed`; `--check` refuses any other, and `--repair --apply EMS-### --to <category>`
writes it. An Order's category is its folder inside the series or `NEM/` — `open/`,
`on-hold/`, `rework/`, and `queued/`, which is open — and the closed ones stand at the
top. The Rust `--bundle --out EMS-###` writes into `open/`, `--out EMS-###/<category>`
into that one, and the number counts every category; closing an Order moves its folder up.
Each act shows what it would write and writes nothing until `--yes`.

```bash
glyph --new-series "the title" --out .guidelines/.orders            # EMS-### with the next number
glyph --file edited.pgml --bundle --over ORD-0007 --out .guidelines/.orders/EMS-002
```

`--over` saves a source over an Order. One in `queued/` has not started, and is
written over under its own number; any other stays as it is, and the source is
emitted as a new Order that claims it, `[ovr[ref'ORD-0007']]`. The difference is
shown first, and nothing is written until `--yes`.

A loose Order keeps its configuration at its own head, a JSON object between two
lines `---`, with the places of its nodes on the plane in `positions`:

```
---
{"positions": {"rev'a.txt'": {"x": 80, "y": 40}}}
---
[rev'a.txt']
```

The engine reads what follows it, and `--bundle` writes it into the package as
`<configuration>`. Bundled into a series, the source goes in without it and the
`EMS.json` takes the positions, which the series' bundles leave out.

`emitted` in the manifest is `SOURCE_DATE_EPOCH` when that variable exists, and
the zip's clock is UTC: the same source at the same moment gives the same bytes.
The zip is written by the repository itself (`store` method, no compression).
In the app, **emitir ORD** does the same; a browser cannot see a folder, so the
number comes from `localStorage` and stays editable.

The app shows one section at a time, picked in the menu panel. **Pacotes** keeps the
user's own packages: a `<glyph-package>` in `.xml`, or a `.pgml`, is imported, called
as `[--name]` from any source, and exported again as `.xml`. **Perfis** keeps one or
more profiles on the machine, each with its own templates, moulds, packages, language
and destination, and moves one between machines as a `.glyph-profile.json` file.

---

## The Rust engine

The engine is migrating to Rust, one crate per core module, each held to the
oracle the JS writes at the commit under test (`npm run check:rust`). New
features land in the Rust engine only; the JS core stays the reference until it
leaves ([`INTAKE-JS-EXIT.md`](.guidelines/.orders/INTAKE-JS-EXIT.md)).

| series | what it builds |
|---|---|
| [`EMS-001`](.guidelines/.orders/EMS-001/README.md) | the Rust engine answering the app and the CLI with the JS bytes — closed |
| [`EMS-002`](.guidelines/.orders/EMS-002/README.md) | Glyph 100% in Rust: virtual paths, the envelope schema and its gate, `EMS.json`, coherence, repair, bundling |
| [`EMS-003`](.guidelines/.orders/EMS-003/README.md) | the 2D view: a package drawn with its icons on a plane, edited by its links |
| [`EMS-004`](.guidelines/.orders/EMS-004/README.md) | *The Explorer*: the frontend, finished whole before any new feature is wired |

Each series' register says which Orders are closed, built or queued.

| binary | does |
|---|---|
| `glyph` | the CLI, `--serve` / `--install`, `--bundle` / `--check` / `--repair`, and `--lsp`, the language server an editor starts on stdio |
| `glyph-engine` | the engine protocol on stdio, one JSON request a line |
| `glyph-vpath` | virtual paths: `file#selector` or a `NodeID` resolved to an exact slice (`npm run vpath -- resolve '<file>#<selector>' --text`) |
| `glyph-icons` | the icon set the app draws |

`rust/crates/` holds the ports (`glyph-util`, `-vocab`, `-version`, `-stores`,
`-lex`, `-logic`, `-templates`, `-rules`, `-parse`, `-xml`, `-envelope`, `-burn`,
`-inverse`, `-protocol`, `-bundle`, `-diff`, `-trace`, `-schema`, `-json`) and the
new capabilities with no JS oracle (`glyph-lsp`, `glyph-vpath`, `glyph-icons`).
`node scripts/crate-graph.js` prints the arrows between them.

---

## Tooling

- **Claude Code plugin `glyph-markup`.** This repository is the plugin:
  `.claude-plugin/plugin.json` declares it and `commands/` is its slash-command
  tree (`/glyph-markup:xml`, `:ast`, `:hgml`, `:diag`, `:expand`, and the commands
  over the repository's Orders). `npm run plugin` writes
  `.scope/dist/glyph-markup.plugin`, every file derived, and refuses when the
  manifest's version is not the engine's.
- **Skill `/glyph-markup`.** `.claude/skills/glyph-markup/` is generated by
  `node scripts/build-skill.js`, which also mirrors it to
  `.agents/skills/glyph-markup/`; `npm run check` refuses when it drifts from the
  engine.
- **VS Code extension** ([`vscode-extension/`](vscode-extension/README.md)):
  `.pgml` and `.hgml` highlighting, formatting and live diagnostics from the
  repository's own parser, and the hover on a PIN from the installed `glyph`.
- **Conformance** ([`conformance/`](conformance/README.md)): `examples.json`
  holds hand-written sources and the XML the engine answers; `golden.json` holds
  the same XML derived from the spec before the emitter existed.

---

## After editing

| you touched | run |
|---|---|
| a `.js` of the app | reload the page |
| `.guidelines/.sources/rules.json`, `templates.json`, `expansions.txt` or `GLOSSARY.md` | `node scripts/build-templates.js` (or `npm run build`) |
| any file of `.guidelines/`, this README or `CLAUDE.md` | `npm run vpath -- build` |

`build-templates.js` regenerates `scripts/glyph-data.js` and
`.guidelines/.sources/expansions.json`, the copies the engine loads. It refuses
to generate when the composition table has a cycle or an undefined dependency,
or when a command lacks a glossary entry.

The virtual-path index binds this README to the CLI's flag block (the front
matter above): when the flags change without the README, `npm run check` fails.

## Verify

```bash
npm run check        # generation checks, globals, the DAG, the seam/crate/link graphs, the ladder, the vpath index, the icons, the suite, the XSD gate over .orders/, Order coherence, the VS Code extension
npm run check:rust   # crate arrows and weights, rustfmt, clippy with warnings denied, the oracle at this commit, cargo test
```

Both need `cargo` and exit non-zero on failure. One step per commit, green at
each one.

---

## Where things live

`/scripts` holds JavaScript, `rust/` the Rust workspace, `.guidelines/` everything
normative a human edits — documents and data stores. The root keeps the entry
points: this file, the changelog, the app and the manifests. A file is placed by
its kind, not its author: the generated `glyph-data.js` sits in `/scripts`, the
generated `expansions.json` beside its source `expansions.txt`.

| path | role |
|---|---|
| `glyph-engine-alias.html` · `glyph-engine.css` | the app — interface only |
| `scripts/glyph-parser.js` | the core's public face, assembled from `scripts/core/` |
| `scripts/core/` | the JS engine, thirteen modules: `util ← vocabulary ← stores ← lexer ← logic ← {templates, rules} ← parser ← emit-xml ← {emit-ast, burn}`, plus `inverse`; `node scripts/seam-graph.js` prints it |
| `scripts/glyph-ui.js` · `glyph-series.js` · `glyph-moulds.js` | interface, its Orders card, and the moulds (pt-BR) |
| `scripts/glyph-cli.js` · `glyph-zip.js` | the JS command line and its zip writer |
| `scripts/glyph-protocol.js` · `glyph-transport.js` | the engine as a process, and the app's switch to it |
| `scripts/serve-dev.js` | the Node server and `POST /engine` relay |
| `scripts/glyph-plugin.js` · `build-plugin.js` · `commands/` · `.claude-plugin/` | the plugin |
| `rust/` | the Rust workspace |
| `.guidelines/.sources/` | the language: norms, data stores, grammar, glossary, schema |
| `.guidelines/.orders/` | the Orders, in series, and the intakes that feed them |
| `.guidelines/.shortcuts/` | the entry index and the virtual-path index |
| `conformance/` | conformance vectors |
| `vscode-extension/` | editor support |
| `.claude/skills/glyph-markup/` · `scripts/glyph-data.js` · `.guidelines/.sources/expansions.json` | **generated** — never edited by hand |

## Documentation

| document | answers |
|---|---|
| [`.shortcuts/README.md`](.guidelines/.shortcuts/README.md) | where the work stands, what comes next, which document answers what |
| [`GLOSSARY.md`](.guidelines/.sources/GLOSSARY.md) | **what** each command is — the normative reference |
| [`SIGNATURES.md`](.guidelines/.sources/SIGNATURES.md) | **how many** operands each one asks for |
| [`glyph-grammar.ebnf`](.guidelines/.sources/glyph-grammar.ebnf) | the syntax, formally |
| [`XML_REFERENCE.md`](.guidelines/.sources/XML_REFERENCE.md) | bracket → XML, element by element — checked by the suite |
| [`PACKAGE_TARGET.md`](.guidelines/.sources/PACKAGE_TARGET.md) | what the emitted document may do |
| [`HGML_PLAN.md`](.guidelines/.sources/HGML_PLAN.md) | the `.hgml` format: plan and state |
| [`ICONS.md`](.guidelines/.sources/ICONS.md) | the icon table of the 2D view |
| [`CHANGELOG.md`](CHANGELOG.md) | what changed and why |

The engine derives from `GLOSSARY.md`, and the suite fails if the two drift
apart (`X-01`, `X-14`). `XML_REFERENCE.md` is held to the emitter the same way
(`D-03`, `D-06`): every row of its tables is compared against the engine.

## Versioning — `release.frontend.rules.minor`

| digit | moves when |
|---|---|
| `release` | the emitted document changes shape, or the grammar gains or loses a construct |
| `frontend` | HTML, CSS, interface |
| `rules` | `rules.json`, constraints, valency, vocabulary |
| `minor` | a two-digit counter for everything else |

No digit resets any other. A batch of Orders that moves the emitted document
moves the number once, when the batch closes. The rule and what each release
decided are in [`.changelog/`](.guidelines/.changelog/README.md).
