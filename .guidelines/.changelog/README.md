# Changelog — como o número se move

> O registro em si é o [`CHANGELOG.md`](../../CHANGELOG.md) na raiz, e continua
> sendo. Este arquivo é o **atalho**: a regra da versão, e o que cada release
> decidiu, para não ser preciso reler tudo.

## O esquema

```
release . frontend . rules . minor
```

| dígito | move quando |
|---|---|
| **release** | o documento emitido muda de forma, ou a gramática ganha/perde construto — trabalho de parser que muda **o que Glyph é** |
| **frontend** | HTML / CSS / interface |
| **rules** | `rules.json`, restrições, valência, **vocabulário** |
| **minor** | contador de dois dígitos para todo o resto |

**Nenhum dígito zera outro.** Foi por isso que o esquema mudou: no antigo, um
dígito que se movia zerava tudo à direita, então mexer só na interface
descartava o número que o motor tinha conquistado.

**Um lote de Ordens que movem o emitido move o número uma vez**, quando o lote
fecha, cada dígito pela maior mudança que ele guarda (decidido em 2026-10-25).

## O que cada release decidiu

| versão | o que moveu o dígito maior |
|---|---|
| **5.13.10.13** | `release`, by the PIN selector: any command takes an `id`, and the `<pin>` writes a `ref`. `frontend` moves six and `minor` two, one for each of the other Orders that closed together, [`EMS-004/ORD-0002`, `ORD-0003` and `ORD-0005` to `ORD-0009`](../.orders/EMS-004/README.md) and [`EMS-003/ORD-0006`](../.orders/EMS-003/README.md): the Explorer |
| **4.7.10.11** | `minor`, by the close of [`EMS-004/ORD-0004`](../.orders/EMS-004/README.md): the app serves a folder of Orders, its reads and its three runs |
| **4.7.10.10** | `minor`, by the close of [`EMS-004/ORD-0001`](../.orders/EMS-004/README.md): both protocols answer `fromAST`, and an edit on the plane behind the relay calls nothing of the JS core |
| **4.7.10.09** | `minor`, pelas quatro Ordens fechadas desde a 4.7.10.08, [`EMS-002/ORD-0032` a `ORD-0035`](../.orders/EMS-002/README.md) (o Regente, 2026-11-20: cada Ordem conta o próprio movimento, e este número conta as quatro): a página sem store próprio atrás da relay, o `[part]` restaurado, a reestruturação, e o nome de um buraco que atravessa a queima na linha de cabeça do `[ph`, em minúsculas |
| **4.7.10.08** | o lote das que movem o emitido (EMS-002 `ORD-0014` a `ORD-0031`): o documento mudou de forma e a gramática perdeu o dois-pontos e ganhou o elo depois de um nome conhecido; a interface diz *Frame*; o vocabulário e a valência mudaram. Os quatro dígitos sobem um cada |
| **3.6.9.07** | o app roda no motor Rust atrás de `?engine=relay`, e a interface diz *template*, *mould* e *sample*; o `TPL` deixou de ser *mould* no vocabulário. `minor`: o objeto de contexto, o oráculo e as 114 fontes, o motor Rust da EMS-001 até a `ORD-0012`, e o `--bundle` em séries |
| **3.5.8.06** | um kit de cliente releu as próprias queimas: o blend emitia um nome com hífen, e `SCRU`/`QST` soletravam o que a gramática não lê — `H-09` fechou. `CRIT` passou a soletrar o que o §0.3 escreve, e o `--check` compara glossário e tabela. `REQ`/`MAND` com fronteira. Ícone na página |
| **3.4.7.05** | o documento reescrevia conjunção como sequência em silêncio. `<holds>`, `binds`, `ref`, `role`, cerca `[raw]`. `GLOSSARY` §0.1 perdeu *"sem ordem entre eles"*. 98 grafias de elemento entraram |
| **2.4.6.04** | `expansions.json` ganhou `element` **depois** que o dígito que o cobre já tinha sido gasto |
| **2.4.5.01** | o operador chegou ao XML e dois construtos saíram da gramática |
| **1.4.4.01** | quatro formatos, um cartão |
| **1.3.4.00** | o XML ganhou referência, e a referência ganhou teste |
| **1.2.3.00** | `fromXML` — a corrente passou a andar nos dois sentidos |
| **1.2.0.0** | o `.hgml` passou a existir |

## A regra que se aprende relendo

**A causa-raiz que mais se repete neste repositório é uma só:** *uma decisão
tomada num lugar e nunca levada aos outros.* Apareceu no `file://` do README, no
`element` que chegou depois do dígito, no `<needs>` que nascia sozinho na segunda
volta, e na cláusula de ordem do §0.1 que contradizia o motor.

Ao fechar qualquer mudança, a pergunta é: **onde mais isto estava escrito?**
