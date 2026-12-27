# Fontes — os fatos: a linguagem, e o que veio de fora e decidiu

## A linguagem

Os 21 arquivos da linguagem moram aqui desde a
[`EMS-002/ORD-0034`](../.orders/EMS-002/README.md) (o Regente, 2026-11-11, R6 c):
as treze normas e medições — `GLOSSARY.md`, `XML_REFERENCE.md`,
`PACKAGE_TARGET.md`, `BUNDLE_TARGET.md`, `OPERATOR_TARGET.md`, `SIGNATURES.md`,
`HGML_PLAN.md`, `HGML_CONVERGENCE.md`, `PROMOTION_BOUNDARY.md`,
`PROMOTION_MEASUREMENT.md`, `FORMULA_REVIEW.md`, `FUSIONS_WORKSHEET.md` e
`DMHP_IMPORTS.md` — e as oito stores e arquivos que o motor lê —
`templates.json`, `rules.json`, `expansions.txt`, `expansions.json`,
`targets.json`, `ast-schema.json`, `corpus-snapshot.json` e
`glyph-grammar.ebnf`. Qual responde qual pergunta está no
[índice](../.shortcuts/README.md), que aponta para cada um.

## Os ícones

[`ICONS.md`](ICONS.md): a tabela dos ícones — cada comando, o ícone dele ou o ladrilho
reserva, e os ícones que nenhum comando nomeia —, gerada pelo `glyph-icons` do conjunto
que o Regente entregou em `.scope/asset/glyph-icons/`, e nunca editada à mão
([`EMS-003/ORD-0002`](../.orders/EMS-003/README.md)).

## O registro de conteúdo

[`registry/`](registry/README.md): por que o Glyph não usa o `generic-simple-registry-app`,
e onde cada lista dele já mora.

## O registro de estudos

[`STUDY.md`](STUDY.md): uma linha por pergunta que vale medir antes de desenhar — a
pergunta, o que a decide, o instrumento, o estado, e o intake em que virou (o
Regente, 2026-11-11).

## O que veio de fora

> Só entra aqui referência que foi **de fato usada** e que **decidiu alguma
> coisa**. Uma lista de links que não decidiram nada é bibliografia, não atalho.
>
> Reconstruir uma busca externa é o que mais custa ao retomar um projeto — é
> por isso que este eixo existe.

### Documentos

| arquivo | assunto | decidiu |
|---|---|---|
| [`COMPILER_LESSONS.md`](COMPILER_LESSONS.md) | falhas comuns em compiladores, e o que fazer com mensagem de erro | o gatilho **aponta**, não explica; `suggest()` precisa de filtro semântico, não de limiar melhor; ~85% dos erros reais são delimitação, não lógica |
| [`VIRTUAL_PATHS.md`](VIRTUAL_PATHS.md) | o formato `[arquivo][delimitador][seletor]` e a resolução por tipo de alvo | o caminho virtual como endereço de uma fatia, com o seletor por formato |
| [`VIRTUAL_PATHS_CONVERSATION.md`](VIRTUAL_PATHS_CONVERSATION.md) | a conversa que desenhou o endereçamento e o índice | despacho pela extensão, cardinalidade 1, `sources:` no frontmatter do documento, o índice JSON com offsets e hash, e as três medições no histórico do git antes do código |
| [`../../.scope/do-gepeto.md`](../../.scope/do-gepeto.md) | a matemática do `.virtual/`: identidade, ordem e recuperação | identidade estrutural em vez de conteúdo (`NodeID`), manutenção de ordem, índice de recuperação só quando a identidade falha, e a complexidade-alvo — as sete camadas de [`.plan`](../.plan/README.md) §0 |

## Referências externas, por assunto

### Mensagem de erro — o que funciona

- [Not the Silver Bullet: LLM-enhanced Programming Error Messages are Ineffective in Practice](https://arxiv.org/abs/2409.18661) (2024) — GPT-4 venceu o compilador em **1 de 6** tarefas; escritas à mão venceram em **5 de 6**, 35–122 s mais rápido. Conter a solução correta **não basta**.
- [Compiler Error Messages Considered Unhelpful](https://dl.acm.org/doi/10.1145/3344429.3372508) — Becker et al., ITiCSE 2019, 219 referências. Legibilidade depende de comprimento, jargão, estrutura e vocabulário. Detalhar mais **não** simplifica.
- [Elm — amazing, informative, paternalistic error messages](https://jamalambda.com/posts/2021-06-13-elm-errors.html) — esconder a representação interna, dizer o erro exato que se acha ter sido cometido.

### Erros reais, medidos

- [Syntax and Stack Overflow: extracting a corpus of syntax errors and fixes](https://arxiv.org/abs/1907.07803) — distribuição real: 41,8% "sintaxe inválida", 42,9% indentação, 4,3% EOF inesperado, 3,3% literal não fechado. Erro de gente real **difere** do de estudante e do de mutação aleatória.

### Sugestão "did you mean" — armadilhas já pagas

- [Rust RFC 1644 — default and expanded rustc errors](https://rust-lang.github.io/rfcs/1644-default-and-expanded-rustc-errors.html) — os princípios que Rust e Elm convergiram.
- [rust#147595](https://github.com/rust-lang/rust/issues/147595) — o sugeridor não filtra nomes textualmente dissimilares. É o `RULE → TRUE` do Glyph.
- [rust#46332](https://github.com/rust-lang/rust/issues/46332) — tentar capitalização diferente **antes** da distância de edição.
- [cargo#10224](https://github.com/rust-lang/cargo/pull/10224) — distância insensível a maiúsculas.
- [rust#38927](https://github.com/rust-lang/rust/pull/38927) — a sugestão por Levenshtein começou restrita e foi ampliada depois; ampliar cedo produz sugestão confiante e errada.

## A fonte primária, e ela é interna

`glyph-variable-naming-system.pgml` — as onze palavras que o Autor da Ordem
escreveu de verdade e o motor recusou. Vale mais que qualquer corpus sintético,
pelo mesmo motivo que o paper do StackOverflow dá: **erro de gente real
trabalhando não se parece com erro inventado.**
