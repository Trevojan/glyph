# Registro de conteúdo

O [`generic-simple-registry-app`](https://github.com/Trevojan/generic-simple-registry-app) guarda catálogos de registros ligados. **O Glyph não tem conteúdo para ele**, medido em 27 de dezembro de 2026, e por isso esta pasta não traz parâmetros de início.

| Conteúdo | Onde está | Por que fica lá |
| --- | --- | --- |
| Comandos, fórmulas e definições | [`GLOSSARY.md`](../GLOSSARY.md) e [`expansions.txt`](../expansions.txt) | `build-templates.js` gera deles o que o motor carrega, e o `check` recusa divergência |
| Regras e moldes | [`rules.json`](../rules.json) e [`templates.json`](../templates.json) | São as stores que o motor lê |
| Ordens | [`.orders/`](../../.orders/) | O Explorer já as abre, edita e confere |

Se surgir uma lista que nenhuma store cobre, a primeira chamada usa `Registry` como `root`, na raiz do repositório. As chaves estão no [README](https://github.com/Trevojan/generic-simple-registry-app/blob/cloud/README.md) do app.
