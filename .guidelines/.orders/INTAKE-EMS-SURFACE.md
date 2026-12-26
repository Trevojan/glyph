# Intake — the EMS surface: what its Order still asks

> **The measured proposal for `EMS-004/ORD-0005`**, F5 of [`INTAKE-FRONTEND.md`](INTAKE-FRONTEND.md)
> §2 and step 11 of the trail ([`INTAKE-EXPLORER.md`](INTAKE-EXPLORER.md) §5). The part no
> question blocks is built, and what the four answers of §3 decide with it. Engine 4.7.10.09.

## 1. What the page does

The card *Orders* stands on the routes of `ORD-0004`, and every act runs what the command line runs.

| the surface | what it runs |
|---|---|
| the series by title, their Orders, and the NEM | `GET /orders` |
| load an Order or a spec into the source | `GET /orders/<series>/ORD-####`, `GET /orders/EMS-###` |
| start an Order: a block named by the next number, `[ref'EMS']`, and the conventions of the series | the `EMS.json` the read answers |
| emit the source into a series or into the NEM | `POST /orders/bundle`, `--bundle` |
| a refused bundle, shown adapted and confirmed | `--bundle --repair`, then `--yes` |
| the category of a series and of an Order | `GET /orders`, the `state` and the folder ([`INTAKE-ORDER-STATES.md`](INTAKE-ORDER-STATES.md) §8) |
| `-Repair-`: *Move to*, *Add to EMS*, *Move to category*, *Remove* | `POST /orders/repair`, dry first, then confirmed |
| the folder of Orders, asked once and kept in `orders.json` beside the stores (EM-3 a) | `POST /orders/folder` |
| start an EMS (EM-1 a) | `POST /orders/series`, `--new-series "<title>"` |
| save a loaded Order, shown and confirmed (EM-2 c) | `POST /orders/bundle` with `over`, `--bundle --over ORD-####` |
| the drafts of a series, loaded and saved (EM-4 b) | `GET /orders/EMS-###/drafts/<name>`, `POST /orders/draft` |

An Order has not started while it lies in `queued/`: that folder is what `--over` reads to write
one over in place. Every other Order is started.

## 2. What it does not do

| what | why |
|---|---|
| warn of a path that stopped resolving | step 8 of the trail, outside the batch (FE-1 b) |
| save a loose Order from the page | the page saves into an open series; `--over` takes a loose Order too, on the command line |

## 3. The questions

**EM-1. How the surface starts an EMS.**
- a. a command, `glyph --new-series "<title>"`, which writes `EMS-###/` with the next number, an `EMS.json` with the engine and no conventions, an empty spec and a register; a route runs it, as the other three runs
- b. the page writes the files through a route of its own, with no command behind it
- c. a series is started outside the app, as today

**EM-2. What saving a loaded Order does.**
- a. a loaded Order is emitted as a new Order that claims the one it replaces, by the `override` or `instead-of` of the coherence, and the first stays as it was
- b. a command writes the next version of the Order inside its own folder, the earlier versions kept beside it
- c. an Order that has not started is written over in place, and a started one follows a

**EM-3. Which folder the installed Explorer opens.**
- a. the page asks for it once, with a field for the path, and the app keeps the last one in its own folder and opens it on the next launch
- b. `glyph --install --orders <folder>` writes it into the shortcut
- c. the folder the user drops on the shortcut, and none otherwise

**EM-4. Whether the surface lists the drafts.**
- a. it lists them, read only: a draft is loaded into the source and emitted, and its file is edited outside the app
- b. it lists and saves them, by a route that writes a `.pgml` under `drafts/` and nowhere else
- c. it does not list them

**The session's recommendation:** EM-1 a, EM-2 c, EM-3 a, EM-4 b.
- **EM-1 a** keeps the rule of `ORD-0004`: the page writes nothing the command line would not write.
- **EM-2 c** is OR-1 b as it stands: what arrives may enter an open Order that has not started.
- **EM-3 a** needs no command line, which the installed app exists to spare.
- **EM-4 b** puts on the screen what a session writes first, and the Regent reads before an Order is bundled.

By OR-3 a the four keep `ORD-0005` out of *open*. EM-1 and EM-2 change what it builds; EM-3 and
EM-4 may go to an Order of their own, if the Regent prefers `ORD-0005` closed sooner.

**Answered on 2026-12-26:** EM-1 a, EM-2 c, EM-3 a, EM-4 b.
