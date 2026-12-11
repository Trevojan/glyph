---
sources:
  - scripts/glyph-cli.js#@block:flags
---
# Glyph

A shorthand command notation that describes a logical flow down to the smallest
detail. You write `[crit'the parser'][ctx'api/orders.py']`, the engine returns
structured XML to paste into a chat.

The design principle: **an empty slot does not block.** Missing information
becomes `<needs>` in the XML instead of an error — send it incomplete, get it
back filled in.

> **Language.** Everything that reaches the deliverable is English — the
> vocabulary, the definitions, the slot questions, the XML. The interface is
> pt-BR and stays that way.

---

## Run it

### The app — one click

**Double-click `glyph.cmd`.** It starts the server and opens the browser. That
is the whole procedure; there is still nothing to install and no build step.

Or, the same thing by hand:

```bash
node scripts/serve-dev.js
```

> **`file://` no longer works, and this is the one thing to know.** The app used
> to open by double-clicking `glyph-engine-alias.html`. That stopped when the
> module system moved to ESM: `glyph-engine-alias.html` loads the parser and the
> UI as `type="module"`, and a browser refuses a module over `file://` on CORS.
>
> Because the HTML and the CSS still load, the page draws and nothing responds —
> **it looks like a frozen app rather than a load error.** If you see that, you
> opened the file instead of serving it.

### The command line — needs Node

```bash
node scripts/glyph-cli.js "[crit[ctx'the parser']]" --xml
```

Or from a file, with `--file`:

```bash
node scripts/glyph-cli.js --file .guidelines/.orders/ORD-2026-08-30-01.pgml --xml
```

`--file` is the only way in from disk, and a bare path is **refused** rather than
guessed. Until it existed the engine had no filesystem entry point at all, so
`glyph-cli.js order.pgml` compiled the ten-character string `"order.pgml"` and
answered, confidently, about a filename.

### `--bundle` — a Ordem inteira, numerada como um ADR

```bash
node scripts/glyph-cli.js --file fonte.pgml --bundle --out .guidelines/.orders/EMS-001
```

Numa série — o `--out` é uma pasta `EMS-###` — a Ordem sai como a pasta
`ORD-####/` com as quatro projeções e o manifesto, e o número é a maior pasta
`ORD-####` daquela série, mais um: a contagem reinicia em cada série. Com
`--zip`, a série escreve também `ORD-####.zip` ao lado da pasta, e a contagem,
que conta pastas, não se move. Fora de uma
série, sai `ORD-####.zip` com os mesmos cinco arquivos, numerado pelo maior
`ORD-####` do destino seguido de nada ou de um ponto, e um ID datado como
`ORD-2026-08-30-01` não conta como 2026. É a regra de um ADR, e pela mesma razão.

Into a series, this repository and the plugin bundle with the Rust binary, which
also checks where the Order says it stands (EMS-002/ORD-0040 and ORD-0041):

```bash
cargo run -q --manifest-path rust/Cargo.toml -p glyph-cli --bin glyph -- --file fonte.pgml --bundle --out .guidelines/.orders/EMS-002
```

The claim — `[ref'EMS']` for the series, `[ref'nem']` for a loose Order in
`.orders/NEM/`, `[ref'ORD-####']` for an Order of the same folder — goes into the
manifest as `relates`, and a claim the destination does not answer is refused with
nothing written. `glyph --check .guidelines/.orders` holds every Order bundled from
ORD-0040 on, and `glyph --version` answers the engine's version.

`glyph --repair .guidelines/.orders` keeps the queue of what the check refuses, a
`REPAIR.json` beside the `EMS.json` of each series with findings, and proposes a
destination for each Order; `--apply <Order>` moves it there, or to `--to <folder>`,
adapted to where it lands and numbered there, and `--remove` removes it. Each act
shows what it would write and writes nothing until `--yes` (EMS-002/ORD-0042).

The JS `--bundle` of `glyph-cli.js` stays the reference the command-line oracle
records until the JS leaves.

O momento que o manifesto chama de `emitted`, e que o zip leva, é o de
`SOURCE_DATE_EPOCH` quando a variável existe, e o horário do zip é UTC: a mesma
fonte no mesmo momento dá os mesmos bytes.

No app o botão **emitir ORD** faz o mesmo, com uma diferença declarada: o
**navegador não enxerga pasta**, então lá o número vem do `localStorage` — o
último que aquele navegador emitiu, mais um — e o campo fica editável, porque
quem sabe o que já existe em disco é o Autor da Ordem.

O zip é escrito pelo próprio repositório (`scripts/glyph-zip.js`, método
`store`, sem compressão): zero dependência é propriedade daqui, não acidente.

Modes: `--xml` (default, the deliverable) · `--ast` (JSON inspection panel) ·
`--diag` (diagnostics only) · `--hgml` (the atomic burn) · `--expand` (what a
command is made of) · `--from-xml` (the way back).

### `--from-xml` — the way back

The chain runs both ways since v1.2.3.00. `fromXML()` reads the emitter's own
output back into bracket source, which is what makes the XML panel in the app
editable rather than a display.

```bash
node scripts/glyph-cli.js "$(node scripts/glyph-cli.js "[crit'teste']" --xml)" --from-xml
```
```
[crit'teste']
```

It never throws: bad XML comes back as diagnostics, the way `parse()` answers
bad Glyph with gaps. Two things do not survive the trip and are pinned by
tests so none gets "fixed" silently — content appended past a template's
declared params is dropped, and text holding `'`, a backtick or `[` is
substituted rather than preserved. `<needs>` written by `FRAMES`/`SLOTS` deliberately returns as
*nothing* and is regenerated: it is the engine's question, not the human's answer.

That list used to name `\` and `]` as well, and both were wrong. Measured, one
character at a time: `\` is **preserved**, and `]` never reaches the trip at all
— it **ends a literal at parse time**, under either quote, with no escape of any
kind (backslash, doubling and `&#93;` were each tried and each refused; the
entity dies on the `;`, which is a separator). So a document that quotes Glyph
cannot be written in Glyph. `[logic]…[/logic]` is the one construct that carries
a bracket through, and `.guidelines/.orders/INTAKE-VARIABLES.md` §1.3 proposes the
verbatim fence that generalises it.

### `.hgml` — the atomic burn

Reduces everything to pure hieroglyphs: each composite replaced by its formula
until nothing decomposable is left.

```bash
node scripts/glyph-cli.js "[prob'timeout']" --hgml
```
```
[error
  'timeout'
  [ctx[/ctx]
[/error]
```

It is an **expansion, not a compression** — a composite is worth ~15
hieroglyphs and `[hyp]` reaches 97. The output is still valid Glyph, so it can
be fed back in.

```bash
node scripts/glyph-cli.js CRIT --expand
```
```
CRIT  [composite]  level 2
  formula: [CMP[CTX],[SPEC-CORE],[EVAL[ERROR]]]
  15 hieroglyphs: CMP CTX SPEC CORE REAL CORE CTX DIST SKL REF DEF SPEC CORE CTX ERROR
```

### Self-describing XML

`describe` makes the message carry its own semantics, so whoever reads it does
not need the Glyph vocabulary loaded:

```xml
<review means="A reading sweep looking for error or inconsistency, with no formal comparison.">
  <user-input>the diff</user-input>
</review>
```

Off by default — it changes the deliverable and costs about 59% more XML.

### The server

Not development-only any more: it is how the app is opened, for the reason above.
`glyph.cmd` is a two-line wrapper around it.

```bash
node scripts/serve-dev.js            # serves and opens the browser
node scripts/serve-dev.js --no-open  # serves only
```

Serves at `http://localhost:8731`, and reaches another device on the same
network. It also relays the engine: `POST /engine` takes one JSON request and
answers one JSON line, from `scripts/glyph-protocol.js` in the same node, or
from the Rust `glyph-engine` with `--engine rust`. The app goes through it when
its address carries `?engine=relay`; without it, the app runs on the JS core.

### The Rust engine — needs cargo

```bash
cargo build --release --manifest-path rust/Cargo.toml -p glyph-cli
node scripts/serve-dev.js --engine rust   # then open the app with ?engine=relay
```

`rust/target/release/glyph` answers the flags of `glyph-cli.js` with the same
bytes, and with no argument reads Glyph on stdin and writes the XML.
`glyph-engine` answers the protocol on stdio. Both are held to the oracle the
JS writes at the same commit (`npm run check:rust`); the series that built them,
and where it stops, is [`EMS-001`](.guidelines/.orders/EMS-001/README.md).

### The app with no node — one file

```bash
rust/target/release/glyph --serve        # serves the app at http://127.0.0.1:8732 and opens its window
rust/target/release/glyph --serve --orders .guidelines/.orders   # and the series of that folder under /orders
rust/target/release/glyph --install      # installs itself for this Windows user
rust/target/release/glyph --uninstall    # takes the install back; the stores and the window's profile stay
```

`glyph --serve` answers the page out of the binary and `POST /engine` with
the engine, on one localhost origin, so no node runs. The page opens in a window
of its own, `msedge --app` with a profile in `%LOCALAPPDATA%\Glyph\window\`, and
the engine stops when its last window closes; where Edge is missing the page opens
in the default browser. The engine answers with the stores in
`%APPDATA%\Glyph\stores\` when that folder holds them. `--install` copies the
binary to `%LOCALAPPDATA%\Programs\Glyph\`, marked as a Windows program so that
no console opens behind the window, seeds the stores with this repository's
basic templates without overwriting the ones a user keeps, writes a Start-menu
shortcut, and writes an uninstall entry for *Apps*. Double-clicking `glyph.exe`
does the install and opens the app. `--port N` and `--no-open` adjust `--serve`,
and `--no-register` leaves the registry alone.

`--orders <folder>` opens a folder of Orders for the page (`EMS-004/ORD-0004`):
`GET /orders` lists its series by title and its loose Orders, `GET /orders/EMS-###`
reads a series — its `EMS.json`, register and spec, and the Orders it holds — and
`GET /orders/EMS-###/ORD-####`, or `GET /orders/ORD-…`, an Order's files.
`POST /orders/check`, `/orders/repair` and `/orders/bundle`, sent as
`application/json`, run `--check`, `--repair` and `--bundle` over that folder and
answer `{"code","out","err"}`, what the command line answers for the same input,
byte for byte. A path outside the folder is refused as `OutsideFolder`, a request
from another origin as `ForeignOrigin`, and with no folder opened every route
answers `NoFolder`.

---

## After editing

**Touched a `.js`?** Just reload. The server sends `Cache-Control: no-store`, so
there is nothing to bust — `GLYPH_ASSET_VERSION` in `glyph-engine-alias.html` is
a leftover from the `file://` days and no longer earns a bump.

**Touched anything in `.guidelines/`** — `rules.json`, `templates.json`,
`expansions.txt` or `GLOSSARY.md`? Run the build. Those are the sources;
`scripts/glyph-data.js` and `.guidelines/.sources/expansions.json` are the copies the
engine loads.

```bash
node scripts/build-templates.js
```

The build **refuses to generate** if the composition table has a cycle or an
undefined dependency, or if any command lacks a glossary entry. A silently
opaque command is how drift gets in.

---

## Verify

```bash
npm run check        # the generation checks, globals, the DAG, the seam and crate graphs, the ladder, and the suite
npm run check:rust   # the crate arrows and weights, rustfmt and clippy, the oracle at the commit under test, and cargo test
```

Both exit non-zero on failure, so they work in CI.

---

## Where things live

Three places, by kind. `/scripts` holds **JavaScript**. `.guidelines/` holds
everything **normative** a human edits — the documents and the data stores. The
root keeps only the **entry points**: this file, the changelog and the app.

The criterion is the file's kind, not who wrote it — which is why the generated
`glyph-data.js` (JS) sits in `/scripts`, while the generated `expansions.json`
(data) sits in `.guidelines/` beside `expansions.txt`, the source it is compiled
from. Same base name, different extension: the `.txt` is written, the `.json` is
built.

| file | role |
|---|---|
| `glyph-engine-alias.html` + `glyph-engine.css` | the app — interface only |
| `scripts/glyph-parser.js` | the core's public face — assembles `GlyphCore` from `scripts/core/` |
| `scripts/core/` | the engine, thirteen modules: `util vocabulary version stores lexer logic templates rules parser emit-xml emit-ast burn inverse`; `node scripts/seam-graph.js` prints who imports whom |
| `scripts/glyph-ui.js` · `glyph-moulds.js` | interface and moulds (pt-BR) |
| `scripts/serve-dev.js` | static server, for driving the app in a real browser, and the relay of `POST /engine` |
| `scripts/glyph-cli.js` · `glyph-zip.js` | the command line, and the zip its `--bundle` writes |
| `scripts/glyph-protocol.js` · `glyph-transport.js` | the engine as a process, one JSON request a line, and the app's switch to it (`?engine=relay`) |
| `scripts/glyph-plugin.js` · `commands/` · `.claude-plugin/` | the engine as slash commands |
| `scripts/build-plugin.js` | the plugin as one installable `.plugin` (`npm run plugin`), every file derived |
| `rust/` | the Rust engine, one crate per core module; `node scripts/crate-graph.js` prints the arrows |
| `.guidelines/.sources/rules.json` · `templates.json` | data stores, hand-editable |
| `.guidelines/.sources/expansions.txt` | composition table: atoms and formulas |
| `.guidelines/.history/` | superseded records, kept for provenance |
| `.claude/skills/glyph-markup/` | **generated** — the skill, built by `scripts/build-skill.js` |
| `scripts/glyph-data.js` · `.guidelines/.sources/expansions.json` | **generated** — do not edit |

## Documentation

| document | answers |
|---|---|
| [`GLOSSARY.md`](.guidelines/.sources/GLOSSARY.md) | **what** each command is — the normative reference |
| [`SIGNATURES.md`](.guidelines/.sources/SIGNATURES.md) | **how many** operands each one asks for |
| [`glyph-grammar.ebnf`](.guidelines/.sources/glyph-grammar.ebnf) | the syntax, formally |
| [`CHANGELOG.md`](CHANGELOG.md) | what changed and why |
| [`XML_REFERENCE.md`](.guidelines/.sources/XML_REFERENCE.md) | **bracket → XML**, element by element — checked by the suite |
| [`HGML_PLAN.md`](.guidelines/.sources/HGML_PLAN.md) | where this is going — the `.hgml` format |

The engine derives from `GLOSSARY.md`, not the other way round, and the suite
has checks (`X-01`, `X-14`) that fail if the two ever drift apart.
`XML_REFERENCE.md` is held to the emitter the same way (`D-03`, `D-06`): its
tables are parsed and every row compared against `elName(classify(x))`, so the
reference cannot quietly fall behind the engine.

## Versioning — `app.front.rules.content`

`app` the application as a whole · `front` the interface · `rules` the business
rules · `content` data, constants and where things live.

**No digit resets any other.** Digits move independently and keep their place —
touching the interface alone must not discard the number the engine earned. See
the versioning note at the top of [`CHANGELOG.md`](CHANGELOG.md) for why the
earlier resetting scheme was dropped.
