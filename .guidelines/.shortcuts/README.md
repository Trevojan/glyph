# Atalhos — comece por aqui

> **O ponto de entrada.** Quem retoma o Glyph lê este arquivo primeiro e só
> então abre o que precisa. O objetivo é que apenas **o passo anterior, o atual
> e o próximo** precisem ser decifrados; todo o resto se alcança por atalho em
> vez de ser reconstruído por inferência.
>
> Este índice **aponta**. Nunca copia. Se um fato está em dois lugares, um dos
> dois está errado e ninguém sabe qual.

## Onde estou

| | |
|---|---|
| versão | **4.7.10.09** |
| suíte | `npm run check` — green, 47 buckets, 119 sources declared in the snapshot, one with characters outside the BMP; `npm run check:rust` checks the format and `clippy` with warnings denied, writes the oracle at the commit under test, and builds and tests `rust/`, on the Rust 1.97.0 that `rust-toolchain.toml` pins |
| EMS-001 | fechada em 2026-11-07: da `ORD-0001` à `ORD-0014`, cada uma com o commit e o digest no [registro da série](../.orders/EMS-001/README.md); a `ORD-0014`, a janela própria, fechou com o val do Regente, e a medição está no [retorno](../.orders/EMS-001/RETURN.md) |
| último marco | the trail to the Explorer, steps 1 to 6 (2026-11-21 and 2026-11-22): the schema and its gate, `EMS.json`, the coherence between Orders, `glyph --repair`, the item scheme and the PIN vocabulary, with bundling into a series through the Rust binary and the burn of a fence (`EMS-002/ORD-0036` to `ORD-0045`), and the 2D view, read and edited by its links (`EMS-003/ORD-0004` and `ORD-0005`). Before that: o nome de um buraco na queima (2026-11-20): a linha de cabeça do `[ph` carrega o nome, em minúsculas, nos dois motores, e a queima de uma Order Matrix relê sem `UnknownCommand` (`EMS-002/ORD-0035`, a 4.7.10.09). Antes disso: a reestruturação (2026-11-11): os 21 arquivos da linguagem, as 13 normas e as 8 stores, moram em `.sources/`, o eixo dos fatos, e um caminho antigo ainda resolve pelo índice (`EMS-002/ORD-0034`). Antes disso: o `[part]` restaurado (2026-11-11): `PT` é o `struct` que fatia um bloco como um bloco fatia uma seção, o primeiro literal é o nome dele, cada literal seguinte um nível do rótulo, e a parte que nenhum `[block` contém pergunta qual bloco ela fatia, nos dois motores (`EMS-002/ORD-0033`). Antes disso: a janela própria (2026-11-07): o Explorer instalado abre numa janela do Edge sem barra de endereço e sem console, e o motor para com a última janela (`EMS-001/ORD-0014`), o que fecha a EMS-001. Antes disso: os caminhos virtuais (2026-10-23): `glyph-vpath` resolve `arquivo#seletor`, ou um `NodeID` que sobrevive a mover, renomear a chave, o bloco, o arquivo ou o cabeçalho sobre o mesmo corpo, para uma fatia exata, com offsets — e o que a identidade não segue, o cabeçalho renomeado com o corpo mudado, volta pelo conteúdo, como *index miss* —, sobre um índice de `.guidelines/` que o `npm run check` mantém honesto, e o `README.md` fica defasado quando as flags da CLI mudam sem ele (`EMS-002/ORD-0001` a `ORD-0004`). Antes disso: o Glyph responde em Rust (2026-09-26): o app, atrás de `?engine=relay`, dá pelo motor Rust os mesmos bytes que pelo JS nas 114 fontes, em todo painel (`ORD-0011`), e o binário `glyph` responde as flags do `glyph-cli.js` (`ORD-0012`). Antes disso: o layout das séries e as `ORD-0001` a `ORD-0010`, na nuvem (2026-09-25); o trabalho de 2026-09-24, com as stores como objeto de contexto, o oráculo das 114 fontes, o workspace `rust/`, os nomes ratificados e o plugin; o núcleo em treze módulos |
| EMS-002 | aberta em 2026-10-23, o Glyph 100% em Rust ([registro da série](../.orders/EMS-002/README.md)): da `ORD-0001` à `ORD-0035` fechadas — `glyph-vpath`, o `NodeID`, o índice de recuperação, a manutenção de ordem, a fonte declarada fora do BMP, as regras compiladas fora da store, o `glyph-json`, o registro ao lado do contexto, o `--zip`, o `classify` pela página, os stores de cada caso no snapshot, a régua das crates o Rust que deixa de refazer a cada chamada o que o JS faz uma vez as renomeações (O8, O9, O10) a sintaxe de referência `[ref'nome']`, o alarme de inferência profunda, `<part n>` e `<if cond>`, o blend só no mesmo alvo, os três resíduos de O4 no Rust, e a página sem store próprio atrás da relay — as tabelas do motor uma vez, ao carregar, e só os templates que diferem em cada requisição, nomeados pelo digest; e o `[part]` restaurado, o `struct` que fatia um bloco; e a reestruturação, a linguagem em `.sources/`; o `.plan` §0 está construído. `ORD-0036` to `ORD-0045`, steps 1 to 6 of the trail with bundling through the Rust binary and the burn of a fence, are built and committed, from `0f0f7ec` to `79deb32`, and wait for the Regent's review |
| EMS-003 | aberta em 2026-11-11, a vista 2D ([registro da série](../.orders/EMS-003/README.md)): um pacote desenhado com os ícones do Regente num plano e editado pelos links visíveis; fecharam em 2026-11-21 a `ORD-0001`, o modelo assinado no [`INTAKE-2D-VIEW.md`](../.orders/INTAKE-2D-VIEW.md) §6, a `ORD-0002`, os ícones, com a tabela em [`ICONS.md`](../.sources/ICONS.md), e a `ORD-0003`, o grafo, com `binds` e `ref` no envelope (`schema` 3) e o `scripts/glyph-graph.js`; `ORD-0004`, the read-only view, and `ORD-0005`, editing by the links, closed on 2026-11-21 and are committed as `b175631`. No Order of the series is open, and `ORD-0006` waits in `queued/`, at version 3, for step 11 of the trail, inside the frontend batch of [`INTAKE-FRONTEND.md`](../.orders/INTAKE-FRONTEND.md) |
| EMS-004 | drafted on 2026-12-09, *The Explorer*, the frontend batch ([registro da série](../.orders/EMS-004/README.md)): the spec, the `EMS.json` with the interface's conventions, nine Orders in the queue and the version computed at once, 5.13.10.13 at the close (VER-2 a); `ORD-0001`, the way back through the relay, is bundled and open (2026-12-10), built and committed as `37bd4fb` (2026-12-11), and waits for his review; `ORD-0004`, the series on the served origin, is built ahead of its bundle as `199215e` (2026-12-11, his order of the day); `ORD-0003` and `ORD-0004` are confirmed and bundle after `ORD-0002`, whose draft waits for the Regent with the draft of `ORD-0008` (NUM-1 b, EX-1 b, 2026-12-10; [registro da série](../.orders/EMS-004/README.md)); `ORD-0005` to `ORD-0007` are built ahead of their bundles, on the answers of 2026-12-26, and their drafts wait for him |
| próximo | the frontend, finished whole before any new feature is wired (the Regent, 2026-11-24), as a series of its own, `EMS-004`, *The Explorer*: F1 to F7, the PIN selector of step 7 and `DIAG-SPANS`, F2 and F3 first with F1 beside them, the frontend digit moving with each Order (the answers of 2026-12-09, [`INTAKE-FRONTEND.md`](../.orders/INTAKE-FRONTEND.md) §5). Step 7 is answered whole, PS-1 to PS-9, PX-1 and PX-2 ([`INTAKE-PIN-SELECTOR.md`](../.orders/INTAKE-PIN-SELECTOR.md) §5 and §7), and SC-2 and ST-4 too (2026-12-10). `EMS-003/ORD-0004` and `ORD-0005` and `EMS-002/ORD-0036` to `ORD-0045` are committed and wait for his review, and the three `EMS.json` drafts for his reading. The rest that waits for him is in [`.plan`](../.plan/README.md), *Open after the answers of 2026-12-10* |
| última rodada do Regente | **2026-12-26**: the 12 questions the frontend waited on, EM-1 to EM-4, ST-6, SC-5, PY-1 to PY-3 and PV-1 to PV-3, as the session recommended, in [`.decisions/`](../.decisions/README.md); and **2026-12-11**: an exception for testing, the full gate once over the batch, and the next Orders of `EMS-004` developed, in [`.decisions/`](../.decisions/README.md); and **2026-12-09**: FE-1 to FE-4, SC-1, SC-3, SC-4, OR-1 to OR-3, ST-1 to ST-3, ST-5, VER-1, CL-1, CL-2, CO-4, RQ-1, RQ-2 and PN-1 to PN-3 — the frontend batch as `EMS-004`, the intake rule gone with the count, *on-hold* the fourth category, and new features into the Rust engine only — in [`.decisions/`](../.decisions/README.md); and **2026-11-24**: the frontend is finished, whole, before any new feature is wired, in [`.decisions/`](../.decisions/README.md); and **2026-11-22**: the answers to RP-1 to RP-4 and CO-1 to CO-5, which `EMS-002/ORD-0040` left, and two rules of his own — several Orders open at once while none waits on a blocking question, and the categories open, closed and rework for Orders and Emissions — in [`.decisions/`](../.decisions/README.md); and **2026-11-21**: as 54 perguntas da folha de 2026-11-20 e as que a sessão fez construindo a `EMS-003` — a vista 2D com a posição na `EMS.json` da série, o XSD em duas Ordens, uma por validador, as skills genéricas dentro do binário e no bundle, a casca `tauri` com a ADR assinada, a saída do JS com o tooling e os vetores de conformidade, as cercas da queima só no Rust, os intervalos dos diagnósticos em duas Ordens, a fila do `repair` uma por série e a coerência só no Rust, o gerador dos ícones em Rust, e o `schema` 3 do envelope ratificado; e **2026-11-18**: a medição dos objetos de contexto espera o XSD, os dois braços dos caminhos virtuais seguem devidos, o trabalho do `/regency:proceed` commitado com a linha da sessão enviada, e o `note` do `package.json` no presente; e **2026-11-17**: a linha da sessão recebe o trabalho mais novo — `main`, `claude/inspiring-mendel-vt8atd` e `explorer-screens` mesclados —, a `ORD-0033` e a `ORD-0034` aceitas, o Rust preso em 1.97.0 com `rustfmt` e `clippy`, e as cinco decisões de agente que esperavam ratificadas — em [`.decisions/`](../.decisions/README.md) |

## Os sete eixos

| eixo | o que guarda |
|---|---|
| [`.sources/`](../.sources/) | os fatos: a linguagem, as 13 normas e as 8 stores, e as referências externas de fato usadas, com o que cada uma **decidiu** |
| [`.plan/`](../.plan/) | o que vem a seguir, e o que ficou para depois |
| [`.decisions/`](../.decisions/) | decisões tomadas, quem decidiu, e a razão |
| [`.constraints/`](../.constraints/) | o que o projeto **se proíbe** de fazer |
| [`.changelog/`](../.changelog/) | o que mudou, e como o número de versão se move |
| [`.orders/`](../.orders/) | as Ordens — o contrato do que foi entregue, em séries `EMS-###/ORD-####/`; several open at once while none waits on a blocking question (2026-11-22) — e os intakes que as alimentam |
| `.shortcuts/` | este arquivo; [`.virtual/`](.virtual/README.md), a pasta que o agente lê primeiro, e o que cada arquivo dela guarda; [`.virtual/ongoing.json`](.virtual/ongoing.json), o registro de trabalho dos agentes: o que está em andamento, em espera ou só na fila; e [`.virtual/index.json`](.virtual/index.json), o índice dos caminhos virtuais. `npm run vpath -- resolve '<arquivo>#<seletor>'` devolve uma fatia com o endereço e os offsets dela, e `npm run vpath -- list <arquivo>` mostra os seletores de um arquivo |

## O mapa do motor, em cinco linhas

1. **`scripts/glyph-parser.js` é a face pública do núcleo**, que vive em `scripts/core/` — treze módulos, direção estrita `util ← vocabulary ← stores ← lexer ← logic ← {templates, rules} ← parser ← emit-xml ← {emit-ast, burn}`, mais `inverse`; `node scripts/seam-graph.js` mostra. Tudo mais consome a face.
2. A fonte `.pgml` vira **AST** (fonte de verdade), e dela saem três projeções:
   `glyph-package` (XML), o envelope `GlyphAST`, e a queima `.hgml`.
3. **O `.hgml` é derivado da árvore, não anterior a ela** — e por isso não pode
   ser a fonte de verdade. Medido em [`HGML_CONVERGENCE.md`](../.sources/HGML_CONVERGENCE.md) §6.
4. Casa vazia **não é erro**: vira `<needs>`. Severidades: `fix` recusa,
   `ask` pergunta, `note` observa.
5. Toda mudança de formato passa por [`PACKAGE_TARGET.md`](../.sources/PACKAGE_TARGET.md)
   e é medida contra `conformance/`.

## Os documentos que mais se consulta

| quando a pergunta é | abra |
|---|---|
| "que elemento esse comando emite?" | [`XML_REFERENCE.md`](../.sources/XML_REFERENCE.md) |
| "qual trecho de qual arquivo?" | `npm run vpath -- resolve 'arquivo#seletor' --text` (ou um `NodeID`, `n42`), `npm run vpath -- up` para os pais, `before`, `above` e `between` para a ordem, `npm run vpath -- list arquivo` para os seletores, e `npm run vpath -- misses` para as falhas do índice — o índice está em `.virtual/` |
| "o que essa notação significa?" | [`GLOSSARY.md`](../.sources/GLOSSARY.md) §0.1, §0.3 |
| "o documento emitido pode fazer isso?" | [`PACKAGE_TARGET.md`](../.sources/PACKAGE_TARGET.md) |
| "isto é domínio ou síntese?" | [`PROMOTION_BOUNDARY.md`](../.sources/PROMOTION_BOUNDARY.md) §2 |
| "o que o motor promete e não cumpre?" | [`.orders/INTAKE-VARIABLES.md`](../.orders/INTAKE-VARIABLES.md) |
| "o que vale medir antes de desenhar, e o que já foi medido?" | [`.sources/STUDY.md`](../.sources/STUDY.md), o registro de estudos |
| "o que o estudo de setembro mediu e decidiu?" | [`.orders/INTAKE-FIELD-2026-09.md`](../.orders/INTAKE-FIELD-2026-09.md) §5 aponta os outros sete |
| "Rust?" | [`.orders/INTAKE-RUST.md`](../.orders/INTAKE-RUST.md) — os dois lados, pesados; o Regente decidiu migrar ([`.decisions/`](../.decisions/README.md), 2026-09-24) |
| "a escada de migração perde alguma coisa?" | [`.orders/INTAKE-RUST-LADDER.md`](../.orders/INTAKE-RUST-LADDER.md) — a escada medida contra o motor, e o que o vendoring compra (§9); §8 é o que espera o Regente |
| "o que se constrói em Rust, e em que ordem?" | [`.plan/`](../.plan/README.md) §5, as séries EMS-001 e [EMS-002](../.orders/EMS-002/README.md) |
| "duas fontes, uma intenção?" | [`HGML_CONVERGENCE.md`](../.sources/HGML_CONVERGENCE.md) |
| "como escrever um exemplo de conformidade?" | [`conformance/README.md`](../../conformance/README.md) |
| "como escrevo Glyph?" | a skill em [`.claude/skills/glyph-markup/`](../../.claude/skills/glyph-markup/) — gerada, e provada contra o motor |

## Os outros documentos

| documento | o que guarda |
|---|---|
| [`BUNDLE_TARGET.md`](../.sources/BUNDLE_TARGET.md) | o que é saída de nível de produção aqui |
| [`OPERATOR_TARGET.md`](../.sources/OPERATOR_TARGET.md) | `-` e `,` da árvore até o XML e de volta |
| [`SIGNATURES.md`](../.sources/SIGNATURES.md) | assinaturas e aridades, tabela normativa |
| [`HGML_PLAN.md`](../.sources/HGML_PLAN.md) | o `.hgml`: plano e estado |
| [`FORMULA_REVIEW.md`](../.sources/FORMULA_REVIEW.md) | o que mudou entre as duas passadas das fórmulas |
| [`PROMOTION_MEASUREMENT.md`](../.sources/PROMOTION_MEASUREMENT.md) | a medição de onde o `PROMOTION_BOUNDARY.md` saiu |
| [`DMHP_IMPORTS.md`](../.sources/DMHP_IMPORTS.md) | o que vale trazer do DMHP, e o que não |
| [`FUSIONS_WORKSHEET.md`](../.sources/FUSIONS_WORKSHEET.md) | as fusões da v1.7, documento histórico |
| [`E0b-ARCHITECT-RETURN.md`](../.orders/E0b-ARCHITECT-RETURN.md), [`E2-PLAN.md`](../.orders/E2-PLAN.md) | o retorno do arquiteto e o plano de rederivação da ordem de agosto, `ORD-2026-08-30-01` |
| [`.orders/INTAKE-VSCODE-AUTHORING.md`](../.orders/INTAKE-VSCODE-AUTHORING.md) | escopo e estado da extensão VS Code para PGML/HGML |
| [`.ux/explorer/`](../.ux/explorer/README.md) | as telas do Glyph Explorer que o Regente trouxe do Figma em 2026-11-12, conferidas contra o motor, e os cinco pontos abertos delas |

## Vocabulário do projeto

Em [`GLOSSARY.md`](../.sources/GLOSSARY.md) §8: quem decide (Regente, Autor da Ordem,
ADR, DC), como o trabalho se ordena (EMS, ORD, val, bank, o retorno, handoff,
intake), o app Rust (motor, visual, Glyph Explorer, oráculo) e os nomes que o
Regente ratificou (template, mould, sample, Order Matrix, snippet, layout).
